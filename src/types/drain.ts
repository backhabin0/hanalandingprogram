import type { LandingPageStatus } from "./landing";
import type { OpeningHours } from "@/lib/drain/hours";

/** 모든 지역 페이지에 같이 나오는 질문. 업체 정보 화면에서 고친다. */
export interface BusinessFaq {
  question: string;
  answer: string;
  isActive: boolean;
}

export interface BusinessService {
  name: string;
  description: string;
}

/** 모든 페이지가 같이 쓰는 업체 정보. 관리자 "업체 정보" 화면에서만 고친다. */
export interface SiteBusiness {
  name: string;
  phone: string;
  address: string;
  /** 예전 방식의 자유 글. 요일별 입력(openingHours)이 없을 때만 화면에 나온다. */
  businessHours: string;
  /** 요일별 영업시간. null이면 자유 글을 쓴다. */
  openingHours: OpeningHours | null;
  kakaoUrl: string;
  representativeName: string;
  businessNumber: string;
  /** 비워 두면 "현장 확인 후 안내" 문구를 쓴다. */
  priceBasis: string;
  services: BusinessService[];
  /** 공통 질문. DB에 아직 없으면 기본 질문 5개. */
  faqs: BusinessFaq[];
}

/** district = 시·구, dong = 동 */
export type RegionLevel = "district" | "dong";

export interface DrainCase {
  /** 아직 저장하지 않은 사례는 없다. */
  id?: string;
  title: string;
  description: string;
  /** yyyy-mm-dd 또는 빈 글자 */
  caseDate: string;
  imageUrl: string;
  imageAlt: string;
  isActive: boolean;
}

export interface DrainFaq {
  id?: string;
  question: string;
  answer: string;
  isActive: boolean;
}

/** 관리자 화면에서 입력하는 값. */
export interface DrainPageInput {
  slug: string;
  regionLevel: RegionLevel;
  regionName: string;
  parentId: string | null;
  neighborIds: string[];
  arrivalNote: string;
  intro: string;
  /** null = 자동으로 만든 값을 쓴다. */
  seoTitle: string | null;
  seoDescription: string | null;
  mainImageUrl: string;
  mainImageAlt: string;
  cases: DrainCase[];
  faqs: DrainFaq[];
}

export interface DrainPage extends DrainPageInput {
  id: string;
  status: LandingPageStatus;
  updatedAt: string;
}

/** 목록, 내부 링크, sitemap에 쓰는 짧은 정보. */
export interface DrainPageLink {
  id: string;
  slug: string;
  regionLevel: RegionLevel;
  regionName: string;
  parentId: string | null;
  neighborIds: string[];
  updatedAt: string;
}
