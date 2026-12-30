import type { LandingPageStatus } from "./landing";

export interface BusinessService {
  name: string;
  description: string;
}

/** 모든 페이지가 같이 쓰는 업체 정보. 관리자 "업체 정보" 화면에서만 고친다. */
export interface SiteBusiness {
  name: string;
  phone: string;
  address: string;
  businessHours: string;
  kakaoUrl: string;
  representativeName: string;
  businessNumber: string;
  /** 비워 두면 "현장 확인 후 안내" 문구를 쓴다. */
  priceBasis: string;
  services: BusinessService[];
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
