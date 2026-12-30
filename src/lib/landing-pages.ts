import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import type { LandingPageStatus, LandingPageSummary } from "@/types/landing";
import type { DrainCase, DrainFaq, DrainPage, DrainPageLink, RegionLevel } from "@/types/drain";

type Tables = Database["public"]["Tables"];
export type LandingPageRow = Tables["landing_pages"]["Row"];
type LandingCaseRow = Tables["landing_cases"]["Row"];
type LandingFaqRow = Tables["landing_faqs"]["Row"];
type SeoRow = Pick<Tables["landing_page_seo_settings"]["Row"], "seo_title" | "seo_description">;

const ASC = { ascending: true } as const;

export function mapCaseRow(row: LandingCaseRow): DrainCase {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    caseDate: row.case_date ?? "",
    imageUrl: row.image_url ?? "",
    imageAlt: row.image_alt ?? "",
    isActive: row.is_active,
  };
}

export function mapFaqRow(row: LandingFaqRow): DrainFaq {
  return { id: row.id, question: row.question, answer: row.answer, isActive: row.is_active };
}

export function mapPageLink(row: LandingPageRow): DrainPageLink {
  return {
    id: row.id,
    slug: row.slug,
    regionLevel: row.region_level as RegionLevel,
    regionName: row.region_name ?? "",
    parentId: row.parent_page_id,
    neighborIds: row.neighbor_page_ids ?? [],
    updatedAt: row.updated_at,
  };
}

export function mapDrainPage(
  row: LandingPageRow,
  seo: SeoRow | null,
  cases: LandingCaseRow[],
  faqs: LandingFaqRow[]
): DrainPage {
  return {
    ...mapPageLink(row),
    status: row.status as LandingPageStatus,
    arrivalNote: row.arrival_note ?? "",
    intro: row.description ?? "",
    seoTitle: seo?.seo_title ?? null,
    seoDescription: seo?.seo_description ?? null,
    mainImageUrl: row.main_image_url ?? "",
    mainImageAlt: row.main_image_alt ?? "",
    cases: cases.map(mapCaseRow),
    faqs: faqs.map(mapFaqRow),
  };
}

/** 상담·통계 화면용. 예전 글의 기록도 봐야 하므로 모든 페이지를 준다. */
export async function getLandingPages(): Promise<LandingPageSummary[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("landing_pages")
    .select("id, business_name, title, slug, status, updated_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    businessName: row.business_name,
    title: row.title,
    slug: row.slug,
    status: row.status as LandingPageStatus,
    updatedAt: row.updated_at,
  }));
}

export interface AdminDrainRow extends DrainPageLink {
  status: LandingPageStatus;
  /** 직접 적은 검색 제목. null이면 자동 제목을 쓴다. */
  seoTitle: string | null;
}

/** 관리자 목록: 하수구 페이지 전체(공개·비공개). */
export async function getAdminDrainRows(): Promise<AdminDrainRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("landing_pages")
    .select("*")
    .eq("page_kind", "drain")
    .order("region_name", ASC);
  if (error) throw error;
  const { data: seo, error: seoError } = await supabase
    .from("landing_page_seo_settings")
    .select("landing_page_id, seo_title")
    .not("seo_title", "is", null);
  if (seoError) throw seoError;
  const titles = new Map((seo ?? []).map((row) => [row.landing_page_id, row.seo_title]));
  return (data ?? []).map((row) => ({
    ...mapPageLink(row),
    status: row.status as LandingPageStatus,
    seoTitle: titles.get(row.id) ?? null,
  }));
}

/** 보관 중인 예전 글. 상태만 보여 주고 고치거나 지우지 않는다. */
export async function getLegacyRows(): Promise<{ id: string; name: string; slug: string; status: LandingPageStatus }[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("landing_pages")
    .select("id, business_name, slug, status")
    .eq("page_kind", "legacy")
    .order("slug", ASC);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.business_name,
    slug: row.slug,
    status: row.status as LandingPageStatus,
  }));
}

/** 관리자 편집 화면: 하수구 페이지 하나와 딸린 사례·FAQ(숨긴 것 포함). */
export async function getAdminDrainPage(id: string): Promise<DrainPage | null> {
  const supabase = await createSupabaseServerClient();
  const { data: row, error } = await supabase
    .from("landing_pages")
    .select("*")
    .eq("id", id)
    .eq("page_kind", "drain")
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;

  const [seo, cases, faqs] = await Promise.all([
    supabase.from("landing_page_seo_settings").select("seo_title, seo_description").eq("landing_page_id", id).maybeSingle(),
    supabase.from("landing_cases").select("*").eq("landing_page_id", id).order("sort_order", ASC).order("created_at", ASC),
    supabase.from("landing_faqs").select("*").eq("landing_page_id", id).order("sort_order", ASC).order("created_at", ASC),
  ]);
  const failed = seo.error ?? cases.error ?? faqs.error;
  if (failed) throw failed;

  return mapDrainPage(row, seo.data, cases.data ?? [], faqs.data ?? []);
}
