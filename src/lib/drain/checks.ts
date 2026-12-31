import type { DrainPageInput, SiteBusiness } from "@/types/drain";
import { DESCRIPTION_MAX, DESCRIPTION_MIN, buildDescription, buildTitle, descriptionStatus, placeName, textLength } from "./seo";
import { businessHoursText } from "./hours";

/**
 * 저장할 때의 규칙. 관리자 화면과 서버가 같은 함수를 쓴다.
 *
 * - 막는 것(저장 안 됨): 업체 필수값 빈칸, 빈칸 문구, 예전 업종 글, 순위 약속 문구
 * - 막지 않는 것(안내만): `seoHints`의 검색 점검
 */

// "[확인 필요]", "[지역/인근 동 이름]", "[OO년]" 같은 대괄호 빈칸과 "OO년", "O만원", "OO동" 같은 동그라미 빈칸.
// "OO아파트"처럼 손님 정보를 가린 표현은 막지 않는다.
const BLANK_PATTERN =
  /\[[^\[\]]{1,60}\]|\[지역|(?:^|[^A-Za-z0-9])([OＯ○◯]{1,3}|[Oo]{2,3}|ㅇㅇ)\s*(?:만\s?원|천\s?원|원|년|개월|시간|분|건|회|동(?![가-힣])|시(?![가-힣])|구(?![가-힣]))/;

/** 예전 복합기·CCTV 글이 섞여 들어오지 않게 한다. */
const OLD_BUSINESS_PATTERN = /복합기|cctv/i;

const BANNED_PATTERN = /1위\s*보장|무조건\s*(?:상위\s*)?노출|상위\s*노출\s*보장|최저가|최고(?!령|기온|층|\s?\d)/;

function firstMatch(pattern: RegExp, texts: string[]): string | null {
  for (const text of texts) {
    const match = pattern.exec(text);
    if (match) return match[0].trim();
  }
  return null;
}

export const findBlank = (texts: string[]) => firstMatch(BLANK_PATTERN, texts);

/** 저장을 막는 문구를 찾아 사람이 읽을 이유로 돌려준다. 없으면 null. */
export function findBlockedText(texts: string[]): string | null {
  const blank = firstMatch(BLANK_PATTERN, texts);
  if (blank) return `"${blank}" 같은 빈칸 문구가 남아 있습니다. 실제 내용으로 바꿔 주세요.`;
  const old = firstMatch(OLD_BUSINESS_PATTERN, texts);
  if (old) return `"${old}" 글자는 쓸 수 없습니다. 하수구 작업 내용만 적어 주세요.`;
  const banned = firstMatch(BANNED_PATTERN, texts);
  if (banned) return `"${banned}"처럼 순위를 약속하거나 과장하는 말은 쓸 수 없습니다.`;
  return null;
}

export function businessTexts(business: SiteBusiness): string[] {
  return [
    business.name,
    business.phone,
    business.address,
    businessHoursText(business),
    business.representativeName,
    business.businessNumber,
    business.priceBasis,
    ...business.services.flatMap((s) => [s.name, s.description]),
    ...business.faqs.flatMap((f) => [f.question, f.answer]),
  ];
}

/** 비어 있는 필수값 이름. 비어 있으면 저장하지 않는다. */
export function missingBusinessFields(business: SiteBusiness): string[] {
  const missing: string[] = (
    [
      ["상호", business.name],
      ["전화", business.phone],
      ["주소", business.address],
      ["영업시간", businessHoursText(business)],
    ] as const
  )
    // 예전에 저장된 "[확인 필요]" 같은 글도 빈칸으로 본다.
    .filter(([, value]) => !value.trim() || findBlank([value]) !== null)
    .map(([label]) => label);
  if (!business.services.some((s) => s.name.trim())) missing.push("서비스(1개 이상)");
  return missing;
}

export function resolveSeo(input: DrainPageInput, business: SiteBusiness, parentName: string | null) {
  const place = placeName(input.regionName, input.regionLevel === "dong" ? parentName : null);
  const autoTitle = buildTitle(input.regionName, business.name);
  const autoDescription = buildDescription(place, business);
  return {
    place,
    autoTitle,
    autoDescription,
    title: input.seoTitle ?? autoTitle,
    description: input.seoDescription ?? autoDescription,
  };
}

/** 지역 페이지에서 저장 전 검사하는 글 전부(숨긴 사례·질문도 포함). */
export function pageTexts(input: DrainPageInput, seo: { title: string; description: string }): string[] {
  return [
    seo.title,
    seo.description,
    input.regionName,
    input.arrivalNote,
    input.intro,
    input.mainImageAlt,
    ...input.cases.flatMap((c) => [c.title, c.description, c.imageAlt]),
    ...input.faqs.flatMap((f) => [f.question, f.answer]),
  ];
}

export interface SeoHint {
  key: string;
  ok: boolean;
  /** 잘 됐을 때와 고칠 때 보여 줄 글. */
  text: string;
}

export interface HintContext {
  parentName: string | null;
  /** 시·구 페이지일 때, 손님에게 보이는 하위 동의 수. */
  visibleChildCount: number;
  /** 다른 하수구 페이지들의 제목. */
  otherTitles: string[];
}

/** 검색 제목 권장 길이. 막지 않고 안내만 한다. */
export const TITLE_RECOMMENDED = 30;
const TITLE_RANGE = { min: 15, max: 40 } as const;

/** 기본 제목에 원래 들어가는 말. 서비스 확인에서 뺀다. */
const TITLE_GENERIC_WORDS = new Set(["하수구", "막힘", "뚫음", "배관", "전문", "업체", "출동", "작업"]);

/**
 * 제목에 쓴 말 중 서비스 목록과 보이는 사례 어디에도 없는 말.
 * 지역 이름(앞부분만 쓴 "익산"도), 상호, 기본 제목 단어는 뺀다. 안내용이라 대략 맞추면 된다.
 */
export function titleWordsNotInContent(
  title: string,
  input: DrainPageInput,
  business: SiteBusiness,
  parentName: string | null
): string[] {
  const places = [input.regionName, parentName ?? ""].map((v) => v.trim()).filter(Boolean);
  const nameWords = business.name.split(/\s+/).filter(Boolean);
  const content = [
    ...business.services.flatMap((s) => [s.name, s.description]),
    ...input.cases.filter((c) => c.isActive).flatMap((c) => [c.title, c.description]),
  ].join(" ");
  const serviceNames = business.services.map((s) => s.name.trim()).filter((n) => n.length >= 2);

  const words = title
    .split(/[\s|·,/()\-–—:]+/)
    .map((w) => w.trim())
    .filter((w) => [...w].length >= 2);

  return [...new Set(words)].filter((word) => {
    if (TITLE_GENERIC_WORDS.has(word)) return false;
    if (places.some((p) => p.startsWith(word) || word.startsWith(p))) return false;
    if (nameWords.includes(word) || business.name.trim() === word) return false;
    if (content.includes(word)) return false;
    if (serviceNames.some((n) => word.includes(n))) return false;
    return true;
  });
}

/** 입력 화면 옆에 보여 줄 간단한 검색 점검. 저장을 막지 않는다. */
export function seoHints(input: DrainPageInput, business: SiteBusiness, context: HintContext): SeoHint[] {
  const { title, description } = resolveSeo(input, business, context.parentName);
  const region = input.regionName.trim();
  const activeCases = input.cases.filter((c) => c.isActive && c.title.trim() && c.description.trim());
  const status = descriptionStatus(description);
  const hasCases = activeCases.length > 0 || (input.regionLevel === "district" && context.visibleChildCount > 0);
  const photoWithoutAlt =
    (Boolean(input.mainImageUrl) && !input.mainImageAlt.trim()) ||
    input.cases.some((c) => c.isActive && c.imageUrl && !c.imageAlt.trim());
  const titleLength = textLength(title.trim());
  const titleLengthOk = titleLength >= TITLE_RANGE.min && titleLength <= TITLE_RANGE.max;
  const unmatched = titleWordsNotInContent(title, input, business, context.parentName);

  return [
    {
      key: "titleLength",
      ok: titleLengthOk,
      text: `검색 제목 ${titleLength}자 (${TITLE_RECOMMENDED}자 안팎을 권장합니다)`,
    },
    {
      key: "titleService",
      ok: unmatched.length === 0,
      text:
        unmatched.length === 0
          ? "제목에 쓴 말이 서비스 목록이나 사례에 있습니다."
          : `제목의 "${unmatched.join('", "')}"이(가) 서비스 목록이나 사례에 없습니다. 실제로 하는 작업인지 확인하세요.`,
    },
    {
      key: "cases",
      ok: hasCases,
      text: hasCases
        ? `보이는 사례 ${activeCases.length}개`
        : input.regionLevel === "district"
          ? "사례를 먼저 추가하세요. 이 시·구의 사례나, 사례가 있는 동이 있어야 페이지가 생깁니다."
          : "사례를 먼저 추가하세요. 사례가 없으면 페이지가 생기지 않습니다.",
    },
    {
      key: "title",
      ok: region !== "" && title.includes(region),
      text: region && title.includes(region) ? "검색 제목에 지역 이름이 있습니다." : "검색 제목에 지역 이름을 넣어 주세요.",
    },
    {
      key: "uniqueTitle",
      ok: !context.otherTitles.some((other) => other.trim() === title.trim()),
      text: context.otherTitles.some((other) => other.trim() === title.trim())
        ? "다른 지역과 검색 제목이 같습니다. 시·구 이름을 넣는 등 다르게 고쳐 주세요."
        : "다른 지역과 검색 제목이 겹치지 않습니다.",
    },
    {
      key: "description",
      ok: status === "적당함",
      text: `검색 설명 ${textLength(description.trim())}자 (${DESCRIPTION_MIN}~${DESCRIPTION_MAX}자가 알맞습니다)`,
    },
    {
      key: "photos",
      ok: !photoWithoutAlt,
      text: photoWithoutAlt ? "설명이 없는 사진이 있습니다. 사진에 보이는 내용을 짧게 적어 주세요." : "사진 설명이 모두 있습니다.",
    },
  ];
}
