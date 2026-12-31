import { NEEDS_CHECK } from "./seo";
import type { DrainPage, SiteBusiness } from "@/types/drain";

/** /preview/sample 화면용. 가짜 업체나 가짜 사례를 쓰지 않고 모두 자리표시자로 둔다. */

export const SAMPLE_BUSINESS: SiteBusiness = {
  name: NEEDS_CHECK,
  phone: NEEDS_CHECK,
  address: NEEDS_CHECK,
  businessHours: NEEDS_CHECK,
  openingHours: null,
  kakaoUrl: "",
  representativeName: NEEDS_CHECK,
  businessNumber: NEEDS_CHECK,
  priceBasis: "",
  faqs: [],
  services: [{ name: `${NEEDS_CHECK} 실제로 하는 서비스`, description: "업체 정보 화면에서 입력한 설명이 여기에 나옵니다." }],
};

export const SAMPLE_PARENT_NAME = "OO시";

export const SAMPLE_PAGE: DrainPage = {
  id: "sample",
  slug: "sample-dong",
  status: "private",
  regionLevel: "dong",
  regionName: "OO동",
  parentId: null,
  neighborIds: [],
  arrivalNote: `${NEEDS_CHECK} 이 지역의 실제 출동 안내`,
  intro: "",
  seoTitle: null,
  seoDescription: null,
  mainImageUrl: "",
  mainImageAlt: "",
  cases: [
    {
      id: "sample-case",
      title: `${NEEDS_CHECK} 실제 작업 사례 제목`,
      description: "관리자 화면에서 입력한 실제 작업 내용이 여기에 나옵니다.",
      caseDate: "",
      imageUrl: "",
      imageAlt: "",
      isActive: true,
    },
  ],
  faqs: [
    {
      id: "sample-faq",
      question: "비용은 얼마인가요?",
      answer: "막힌 위치와 상태에 따라 달라서 현장 확인 후 안내합니다.",
      isActive: true,
    },
  ],
  updatedAt: "",
};
