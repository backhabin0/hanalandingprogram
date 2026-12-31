import type { SiteBusiness } from "@/types/drain";

/**
 * 요일별 영업시간. 화면 문장과 구조화 데이터(JSON-LD)가 이 파일 하나를 같이 쓴다.
 * DB를 읽지 않으므로 관리자 화면(브라우저)에서도 쓸 수 있다.
 */

export const DAY_CODES = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
export type DayCode = (typeof DAY_CODES)[number];

export const DAY_LABELS: Record<DayCode, string> = {
  Mo: "월",
  Tu: "화",
  We: "수",
  Th: "목",
  Fr: "금",
  Sa: "토",
  Su: "일",
};

const DAY_NAMES: Record<DayCode, string> = {
  Mo: "Monday",
  Tu: "Tuesday",
  We: "Wednesday",
  Th: "Thursday",
  Fr: "Friday",
  Sa: "Saturday",
  Su: "Sunday",
};

export interface DayHours {
  closed: boolean;
  /** "09:00" 형식. 휴무이면 빈 글자여도 된다. */
  open: string;
  close: string;
}

export interface OpeningHours {
  days: Record<DayCode, DayHours>;
  holidaysClosed: boolean;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 관리자가 "요일별로 입력"을 처음 켰을 때의 빈 표. 시간은 지어내지 않고 비워 둔다. */
export function blankOpeningHours(): OpeningHours {
  const days = {} as Record<DayCode, DayHours>;
  for (const code of DAY_CODES) days[code] = { closed: false, open: "", close: "" };
  return { days, holidaysClosed: false };
}

/**
 * 들어온 값을 검사해 정리한다. 저장할 때와 DB에서 읽을 때 같이 쓴다.
 * 문 여는 요일이 하루도 없으면 value는 null(= 자유 글을 쓴다)이다.
 */
export function checkOpeningHours(raw: unknown): { value: OpeningHours | null; error: string | null } {
  if (raw === null || raw === undefined) return { value: null, error: null };
  if (typeof raw !== "object") return { value: null, error: "영업시간 값이 올바르지 않습니다." };

  const input = raw as { days?: Record<string, unknown>; holidaysClosed?: unknown };
  const days = {} as Record<DayCode, DayHours>;
  let openCount = 0;

  for (const code of DAY_CODES) {
    const day = (input.days?.[code] ?? {}) as Partial<Record<keyof DayHours, unknown>>;
    const closed = day.closed === true;
    const open = typeof day.open === "string" ? day.open.trim() : "";
    const close = typeof day.close === "string" ? day.close.trim() : "";
    const label = `${DAY_LABELS[code]}요일`;

    if (closed) {
      days[code] = { closed: true, open: "", close: "" };
      continue;
    }
    if (!TIME.test(open) || !TIME.test(close)) {
      return { value: null, error: `${label} 시작·끝 시간을 넣거나 "휴무"를 골라 주세요.` };
    }
    if (open >= close) {
      return {
        value: null,
        error: `${label} 끝 시간이 시작 시간보다 늦어야 합니다. 밤 12시를 넘기는 영업은 아직 넣을 수 없습니다.`,
      };
    }
    days[code] = { closed: false, open, close };
    openCount += 1;
  }

  if (openCount === 0) return { value: null, error: "문 여는 요일이 하루 이상 있어야 합니다." };
  return { value: { days, holidaysClosed: input.holidaysClosed === true }, error: null };
}

interface DayGroup {
  codes: DayCode[];
  hours: DayHours;
}

/** 이어진 요일 중 시간이 같은 날을 묶는다. 예: 월~금 같은 시간 → 한 묶음. */
function groupDays(hours: OpeningHours): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const code of DAY_CODES) {
    const day = hours.days[code];
    const last = groups[groups.length - 1];
    if (last && last.hours.closed === day.closed && last.hours.open === day.open && last.hours.close === day.close) {
      last.codes.push(code);
    } else {
      groups.push({ codes: [code], hours: day });
    }
  }
  return groups;
}

function koreanDays(codes: DayCode[]): string {
  const labels = codes.map((c) => DAY_LABELS[c]);
  if (labels.length >= 3) return `${labels[0]}~${labels[labels.length - 1]}`;
  return labels.join("·");
}

/** "월~금 09:00~18:00, 토 09:00~13:00, 일·공휴일 휴무" 같은 문장. */
export function formatOpeningHours(hours: OpeningHours): string {
  const groups = groupDays(hours);
  const parts = groups
    .filter((g) => !g.hours.closed)
    .map((g) => `${koreanDays(g.codes)} ${g.hours.open}~${g.hours.close}`);

  const closedLabels = groups.filter((g) => g.hours.closed).map((g) => koreanDays(g.codes));
  if (hours.holidaysClosed) closedLabels.push("공휴일");
  if (closedLabels.length > 0) parts.push(`${closedLabels.join("·")} 휴무`);
  return parts.join(", ");
}

/**
 * 화면에 보여 줄 영업시간 글. 요일별 입력이 있으면 그것을, 없으면 예전 자유 글을 그대로 쓴다.
 * 빈칸 검사와 공개 전 체크도 이 값을 본다.
 */
export function businessHoursText(business: Pick<SiteBusiness, "openingHours" | "businessHours">): string {
  return business.openingHours ? formatOpeningHours(business.openingHours) : business.businessHours.trim();
}

/** JSON-LD openingHours 값. 예: ["Mo-Fr 09:00-18:00", "Sa 09:00-13:00"] */
export function openingHoursStrings(hours: OpeningHours): string[] {
  return groupDays(hours)
    .filter((g) => !g.hours.closed)
    .map((g) => {
      const first = g.codes[0];
      const last = g.codes[g.codes.length - 1];
      const days = g.codes.length === 1 ? first : g.codes.length === 2 ? `${first},${last}` : `${first}-${last}`;
      return `${days} ${g.hours.open}-${g.hours.close}`;
    });
}

/** JSON-LD openingHoursSpecification 값. 공휴일은 날짜가 정해지지 않아 넣지 않는다. */
export function openingHoursSpecification(hours: OpeningHours): Record<string, unknown>[] {
  return groupDays(hours)
    .filter((g) => !g.hours.closed)
    .map((g) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: g.codes.map((c) => DAY_NAMES[c]),
      opens: g.hours.open,
      closes: g.hours.close,
    }));
}
