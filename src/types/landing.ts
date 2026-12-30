/**
 * 여러 화면이 같이 쓰는 기본 타입. 하수구 페이지 전용 타입은 `src/types/drain.ts`에 있다.
 */

/** `landing_pages.status`의 DB 제약과 같다. */
export type LandingPageStatus = "public" | "private";

/** `consultation_requests.status`의 DB 제약과 같다. */
export type ConsultationStatus = "new" | "contacted" | "completed" | "cancelled";

/** `consultation_requests.inquiry_type`의 DB 제약과 같다. */
export type InquiryType = "consultation" | "quote" | "product" | "service" | "other";

/** `consultation_requests.preferred_contact`의 DB 제약과 같다. */
export type PreferredContact = "phone" | "kakao" | "email";

/** `landing_page_events.event_type`의 DB 제약과 같다. */
export type AnalyticsEventType = "page_view" | "phone_click" | "kakao_click" | "product_cta_click" | "quote_cta_click";

/** 예전 상담 기록에 연결된 항목의 종류. */
export type LandingItemType = "product" | "service";

/** 상담·통계 화면의 페이지 고르기에 쓰는 짧은 정보. */
export interface LandingPageSummary {
  id: string;
  businessName: string;
  title: string;
  slug: string;
  status: LandingPageStatus;
  updatedAt: string;
}

/**
 * Mirrors `consultation_requests` (Stage 10 — `006_create_consultation_requests.sql`)
 * field-for-field. `landingPageId`/`productId` are nullable because both FKs
 * are `ON DELETE SET NULL`: a consultation record must outlive the page or
 * product it was submitted about.
 */
export interface ConsultationRequest {
  id: string;
  landingPageId: string | null;
  productId: string | null;
  inquiryType: InquiryType;
  name: string;
  phone: string;
  email?: string;
  companyName?: string;
  message?: string;
  preferredContact?: PreferredContact;
  privacyConsent: boolean;
  status: ConsultationStatus;
  submissionId?: string;
  createdAt: string;
  updatedAt: string;
}
