import type { SiteBusiness } from "@/types/drain";

/** 화면과 서버가 같이 쓰는 검색 제목·설명 규칙. DB를 읽지 않는다. */

export const DESCRIPTION_MIN = 80;
export const DESCRIPTION_MAX = 120;
export const NEEDS_CHECK = "[확인 필요]";
export const DEFAULT_PRICE_BASIS = "비용은 현장 확인 후 안내합니다.";

export function textLength(value: string): number {
  return [...value].length;
}

export type LengthStatus = "너무 짧음" | "적당함" | "너무 김";

export function descriptionStatus(value: string): LengthStatus {
  const length = textLength(value.trim());
  if (length < DESCRIPTION_MIN) return "너무 짧음";
  if (length > DESCRIPTION_MAX) return "너무 김";
  return "적당함";
}

/** "익산시 영등동"처럼 시·구와 동을 붙인 이름. */
export function placeName(regionName: string, parentName?: string | null): string {
  return [parentName, regionName].map((v) => v?.trim()).filter(Boolean).join(" ") || NEEDS_CHECK;
}

export function buildTitle(regionName: string, businessName: string): string {
  return `${regionName.trim() || NEEDS_CHECK} 하수구 막힘 뚫음 | ${businessName.trim() || NEEDS_CHECK}`;
}

export function buildHeading(place: string): string {
  return `${place} 하수구 막힘 뚫음`;
}

/** 120자를 넘지 않게 문장을 골라 붙인다. */
export function buildDescription(place: string, business: Pick<SiteBusiness, "name" | "services">): string {
  const services = business.services.map((s) => s.name.trim()).filter(Boolean).slice(0, 3);
  const sentences = [
    "실제 작업 사례와 출동 안내, 자주 묻는 질문을 정리했습니다.",
    DEFAULT_PRICE_BASIS,
    `문의는 ${business.name.trim() || NEEDS_CHECK}에 전화로 남겨 주세요.`,
    services.length > 0 ? `작업 종류: ${services.join(", ")}.` : "",
    "막힌 위치와 증상을 알려 주시면 상담에 도움이 됩니다.",
  ].filter(Boolean);

  let result = `${place} 하수구 막힘과 배관 뚫음 상담 안내입니다.`;
  for (const sentence of sentences) {
    const next = `${result} ${sentence}`;
    if (textLength(next) <= DESCRIPTION_MAX) result = next;
  }
  return limitDescription(result);
}

/** 어떤 값이 들어와도 검색 설명이 120자를 넘지 않게 하는 마지막 안전장치. */
export function limitDescription(value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (textLength(text) <= DESCRIPTION_MAX) return text;
  return `${[...text].slice(0, DESCRIPTION_MAX - 1).join("").trimEnd()}…`;
}
