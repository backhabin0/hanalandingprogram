import type { DrainPageInput, SiteBusiness } from "@/types/drain";
import { DESCRIPTION_MAX, DESCRIPTION_MIN, buildDescription, buildTitle, descriptionStatus, placeName, textLength } from "./seo";

/**
 * "공개 전 체크". 관리자 화면과 서버가 같은 함수를 쓴다.
 * 화면의 버튼을 우회해도 서버에서 다시 막힌다.
 */

export interface PublishCheck {
  key: string;
  label: string;
  ok: boolean;
  /** 통과하지 못했을 때 무엇을 하면 되는지. */
  help: string;
}

export interface CheckContext {
  business: SiteBusiness;
  /** 동의 상위 시·구 이름. */
  parentName: string | null;
  /** 시·구 페이지일 때, 공개된 하위 동의 수. 그 동의 사례를 이 지역 사례로 본다. */
  publicChildCount: number;
  /** 다른 하수구 페이지들의 제목. */
  otherTitles: string[];
}

// "[확인 필요]", "[지역/인근 동 이름]", "[OO년]" 같은 대괄호 빈칸과 "OO년", "O만원", "OO동" 같은 동그라미 빈칸.
// "OO아파트"처럼 손님 정보를 가린 표현은 막지 않는다.
const BLANK_PATTERN =
  /\[[^\[\]]{1,60}\]|(?:^|[^A-Za-z0-9])([OＯ○◯]{1,3}|[Oo]{2,3}|ㅇㅇ)\s*(?:만\s?원|천\s?원|원|년|개월|시간|분|건|회|동(?![가-힣])|시(?![가-힣])|구(?![가-힣]))/;

const BANNED_PATTERN = /1위\s*보장|무조건\s*(?:상위\s*)?노출|상위\s*노출\s*보장|최저가|최고(?!령|기온|층|\s?\d)/;

export function findBlank(texts: string[]): string | null {
  for (const text of texts) {
    const match = BLANK_PATTERN.exec(text);
    if (match) return match[0].trim();
  }
  return null;
}

export function findBanned(texts: string[]): string | null {
  for (const text of texts) {
    const match = BANNED_PATTERN.exec(text);
    if (match) return match[0].trim();
  }
  return null;
}

export function businessTexts(business: SiteBusiness): string[] {
  return [
    business.name,
    business.phone,
    business.address,
    business.businessHours,
    business.representativeName,
    business.businessNumber,
    business.priceBasis,
    ...business.services.flatMap((s) => [s.name, s.description]),
  ];
}

export function missingBusinessFields(business: SiteBusiness): string[] {
  return (
    [
      ["상호", business.name],
      ["전화", business.phone],
      ["주소", business.address],
      ["영업시간", business.businessHours],
    ] as const
  )
    .filter(([, value]) => !value.trim() || findBlank([value]) !== null)
    .map(([label]) => label);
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

export function runPublishChecks(input: DrainPageInput, context: CheckContext): PublishCheck[] {
  const { business } = context;
  const { title, description } = resolveSeo(input, business, context.parentName);
  const cases = input.cases.filter((c) => c.isActive && c.title.trim() && c.description.trim());
  const faqs = input.faqs.filter((f) => f.isActive);
  const missing = missingBusinessFields(business);
  const region = input.regionName.trim();

  const pageTexts = [
    title,
    description,
    region,
    input.arrivalNote,
    input.intro,
    input.mainImageAlt,
    ...input.cases.filter((c) => c.isActive).flatMap((c) => [c.title, c.description, c.imageAlt]),
    ...faqs.flatMap((f) => [f.question, f.answer]),
    ...businessTexts(business),
  ];
  const blank = findBlank(pageTexts);
  const banned = findBanned(pageTexts);
  const status = descriptionStatus(description);

  const hasCases = cases.length > 0 || (input.regionLevel === "district" && context.publicChildCount > 0);
  const photoWithoutAlt =
    (Boolean(input.mainImageUrl) && !input.mainImageAlt.trim()) ||
    input.cases.some((c) => c.isActive && c.imageUrl && !c.imageAlt.trim());

  return [
    {
      key: "business",
      label: "상호, 전화, 주소, 영업시간이 모두 있음",
      ok: missing.length === 0,
      help: `업체 정보 화면에서 빈칸을 채워 주세요: ${missing.join(", ")}.`,
    },
    {
      key: "services",
      label: "하는 서비스가 1개 이상 있음",
      ok: business.services.some((s) => s.name.trim()),
      help: "업체 정보 화면에서 실제로 하는 서비스를 추가해 주세요.",
    },
    {
      key: "title",
      label: "검색 제목에 지역 이름이 있음",
      ok: region !== "" && title.includes(region),
      help: region ? `검색 제목에 지역 이름 "${region}" 글자를 넣어 주세요.` : "지역 이름을 먼저 입력해 주세요.",
    },
    {
      key: "uniqueTitle",
      label: "다른 페이지와 검색 제목이 겹치지 않음",
      ok: !context.otherTitles.some((other) => other.trim() === title.trim()),
      help: "같은 제목이 있습니다. 시·구 이름을 넣는 등 다르게 고쳐 주세요.",
    },
    {
      key: "description",
      label: `검색 설명이 ${DESCRIPTION_MIN}~${DESCRIPTION_MAX}자임`,
      ok: status === "적당함",
      help: `지금 ${textLength(description.trim())}자로 ${status}입니다.`,
    },
    {
      key: "cases",
      label: "실제 작업 사례가 1개 이상 있음",
      ok: hasCases,
      help:
        input.regionLevel === "district"
          ? "이 시·구의 사례를 추가하거나, 사례가 있는 동 페이지를 먼저 공개해 주세요."
          : "사례를 먼저 추가하세요. 제목과 작업 내용을 모두 적어야 합니다.",
    },
    {
      key: "photos",
      label: "사진마다 설명이 있음",
      ok: !photoWithoutAlt,
      help: "사진에 실제로 보이는 내용을 짧게 적어 주세요.",
    },
    {
      key: "blank",
      label: "빈칸 문구가 남아 있지 않음",
      ok: blank === null,
      help: `"${blank}" 문구가 남아 있습니다. 실제 내용으로 바꿔 주세요.`,
    },
    {
      key: "banned",
      label: "순위 약속이나 과장 문구가 없음",
      ok: banned === null,
      help: `"${banned}" 문구를 빼 주세요.`,
    },
  ];
}

export function failedMessage(checks: PublishCheck[]): string | null {
  const failed = checks.filter((c) => !c.ok);
  if (failed.length === 0) return null;
  return `빠진 항목이 있습니다. ${failed.map((c) => c.help).join(" ")}`;
}
