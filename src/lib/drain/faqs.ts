import type { BusinessFaq, DrainFaq, SiteBusiness } from "@/types/drain";
import { businessHoursText } from "./hours";

/**
 * 모든 지역 페이지에 같이 나오는 자주 묻는 질문.
 * 업체 정보 화면에서 한 번만 고치고, 지역마다 추가 질문을 더 넣을 수 있다.
 *
 * 답 안의 {영업시간}, {전화}는 업체 정보 값으로 바뀐다.
 * 그래서 영업시간이나 전화가 바뀌어도 질문을 다시 고칠 필요가 없다.
 */

export const FAQ_TOKENS = ["{영업시간}", "{전화}"] as const;

/** 처음 쓸 때 미리 채워 두는 기본 질문. 사실이 정해지지 않은 약속(도착 시간, 가격)은 넣지 않는다. */
export const DEFAULT_FAQS: BusinessFaq[] = [
  {
    question: "비용은 얼마인가요?",
    answer: "막힌 위치와 상태에 따라 달라서 현장 확인 후 안내합니다. 전화로 증상을 알려 주시면 상담에 도움이 됩니다.",
    isActive: true,
  },
  {
    question: "영업시간은 어떻게 되나요?",
    answer: "영업시간은 {영업시간}입니다.",
    isActive: true,
  },
  {
    question: "어떻게 문의하면 되나요?",
    answer: "전화 {전화}로 문의해 주세요. 막힌 곳(싱크대, 변기, 욕실, 하수구 등)과 지금 증상을 알려 주시면 상담에 도움이 됩니다.",
    isActive: true,
  },
  {
    question: "하수구는 왜 막히나요?",
    answer:
      "기름, 음식물 찌꺼기, 머리카락, 휴지 같은 것이 배관 안에 쌓여 막히는 경우가 많습니다. 정확한 원인은 현장에서 확인해야 알 수 있습니다.",
    isActive: true,
  },
  {
    question: "막힘을 예방하려면 어떻게 하나요?",
    answer:
      "기름과 음식물 찌꺼기는 배수구에 버리지 않는 것이 좋습니다. 머리카락은 거름망으로 거르고, 변기에는 휴지 말고 다른 물건을 넣지 않아 주세요.",
    isActive: true,
  },
];

export const defaultFaqs = (): BusinessFaq[] => DEFAULT_FAQS.map((f) => ({ ...f }));

/** 답 안의 {영업시간}, {전화}를 실제 값으로 바꾼다. */
export function fillFaqAnswer(answer: string, business: Pick<SiteBusiness, "phone" | "openingHours" | "businessHours">): string {
  return answer.replaceAll("{영업시간}", businessHoursText(business)).replaceAll("{전화}", business.phone.trim());
}

/** 손님 화면과 구조화 데이터에 나오는 질문: 공통 질문 먼저, 그다음 이 지역 추가 질문. 숨긴 것은 뺀다. */
export function pageFaqs(business: SiteBusiness, regionFaqs: DrainFaq[]): DrainFaq[] {
  const common = business.faqs
    .filter((f) => f.isActive && f.question.trim() && f.answer.trim())
    .map((f, i) => ({ id: `common-${i}`, question: f.question, answer: fillFaqAnswer(f.answer, business), isActive: true }));
  const extra = regionFaqs
    .filter((f) => f.isActive)
    .map((f) => ({ ...f, answer: fillFaqAnswer(f.answer, business) }));
  return [...common, ...extra];
}
