import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSetupMissing } from "@/lib/supabase-errors";
import { mapDrainPage, mapPageLink } from "@/lib/landing-pages";
import { placeName } from "@/lib/drain/seo";
import type { DrainPage, DrainPageLink } from "@/types/drain";

/**
 * 손님에게 보이는 페이지를 읽는 곳.
 *
 * 관리자가 로그인한 채로 공개 페이지를 열면 비공개 글도 DB 권한을 통과한다.
 * 그래서 모든 조회에 공개 조건을 직접 넣는다.
 *
 * 보이는 조건은 `getPublicDrainIndex` 한 곳에서만 정한다.
 * 페이지, 내부 링크, 첫 화면, sitemap이 모두 이 목록을 쓰므로 서로 어긋나지 않는다.
 */

const ASC = { ascending: true } as const;
/** PostgREST는 한 번에 최대 1000줄을 준다. */
const PAGE_SIZE = 1000;

function failLoad(context: string, error: { code?: string; message: string }): never {
  console.error(`[public-landing-pages] ${context} failed:`, error.code, error.message);
  throw new Error("공개 페이지를 불러오는 중 문제가 발생했습니다.");
}

/**
 * 손님에게 보일 하수구 페이지 목록.
 * - 동: 공개 상태이고, 보이는 사례가 1개 이상
 * - 시·구: 공개 상태이고, 자기 사례가 있거나 보이는 동이 1개 이상
 */
export const getPublicDrainIndex = cache(async (): Promise<DrainPageLink[]> => {
  const supabase = await createSupabaseServerClient();

  const pages: DrainPageLink[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("landing_pages")
      .select("*")
      .eq("page_kind", "drain")
      .eq("status", "public")
      .order("region_name", ASC)
      .order("id", ASC)
      .range(from, from + PAGE_SIZE - 1);
    if (isSetupMissing(error)) return [];
    if (error) failLoad("landing_pages index", error);
    pages.push(...(data ?? []).map(mapPageLink));
    if ((data ?? []).length < PAGE_SIZE) break;
  }
  if (pages.length === 0) return [];

  const withCases = new Set<string>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("landing_cases")
      .select("landing_page_id")
      .eq("is_active", true)
      .order("id", ASC)
      .range(from, from + PAGE_SIZE - 1);
    if (error) failLoad("landing_cases index", error);
    for (const row of data ?? []) withCases.add(row.landing_page_id);
    if ((data ?? []).length < PAGE_SIZE) break;
  }

  const dongs = pages.filter((p) => p.regionLevel === "dong" && withCases.has(p.id));
  const parentsOfVisible = new Set(dongs.map((p) => p.parentId));
  const districts = pages.filter(
    (p) => p.regionLevel === "district" && (withCases.has(p.id) || parentsOfVisible.has(p.id))
  );
  return [...districts, ...dongs];
});

export interface PageLinks {
  parent: DrainPageLink | null;
  /** 시·구 페이지에 보여 줄 하위 동. */
  children: DrainPageLink[];
  /** 동 페이지에 보여 줄 이웃 동. 고른 것이 없으면 같은 시·구의 다른 동. */
  neighbors: DrainPageLink[];
  neighborsAreChosen: boolean;
}

export function buildPageLinks(page: DrainPageLink, index: DrainPageLink[]): PageLinks {
  const others = index.filter((p) => p.id !== page.id);
  const dongs = others.filter((p) => p.regionLevel === "dong");
  // 한쪽에서만 골라도 양쪽에서 서로 연결한다.
  const chosen = dongs.filter((p) => page.neighborIds.includes(p.id) || p.neighborIds.includes(page.id));
  const siblings = page.parentId ? dongs.filter((p) => p.parentId === page.parentId) : [];
  return {
    parent: others.find((p) => p.id === page.parentId) ?? null,
    children: page.regionLevel === "district" ? dongs.filter((p) => p.parentId === page.id) : [],
    neighbors: page.regionLevel === "dong" ? (chosen.length > 0 ? chosen : siblings) : [],
    neighborsAreChosen: chosen.length > 0,
  };
}

export interface PublicDrainPage {
  page: DrainPage;
  parentName: string | null;
  links: PageLinks;
}

export const getPublicDrainPage = cache(async (slug: string): Promise<PublicDrainPage | null> => {
  const index = await getPublicDrainIndex();
  const link = index.find((p) => p.slug === slug);
  if (!link) return null;

  const supabase = await createSupabaseServerClient();
  const [row, seo, cases, faqs] = await Promise.all([
    supabase.from("landing_pages").select("*").eq("id", link.id).eq("status", "public").maybeSingle(),
    supabase
      .from("landing_page_seo_settings")
      .select("seo_title, seo_description")
      .eq("landing_page_id", link.id)
      .maybeSingle(),
    supabase
      .from("landing_cases")
      .select("*")
      .eq("landing_page_id", link.id)
      .eq("is_active", true)
      .order("sort_order", ASC)
      .order("created_at", ASC),
    supabase
      .from("landing_faqs")
      .select("*")
      .eq("landing_page_id", link.id)
      .eq("is_active", true)
      .order("sort_order", ASC)
      .order("created_at", ASC),
  ]);
  const failed = row.error ?? seo.error ?? cases.error ?? faqs.error;
  if (failed) failLoad("page detail", failed);
  if (!row.data) return null;

  return {
    page: mapDrainPage(row.data, seo.data, cases.data ?? [], faqs.data ?? []),
    // 시·구 이름은 저장할 때 region 칸에 같이 적어 둔다. 시·구 페이지가 비공개여도 이름은 보인다.
    parentName: row.data.region,
    links: buildPageLinks(link, index),
  };
});

/** 상담 접수와 통계 기록이 쓰는 확인용 조회. 보이는 페이지일 때만 값을 준다. */
export async function getPublicLandingPageContext(slug: string): Promise<{
  id: string;
  businessName: string;
  products: { id: string; name: string; itemType: "product" | "service" }[];
} | null> {
  const index = await getPublicDrainIndex();
  const link = index.find((p) => p.slug === slug);
  if (!link) return null;
  const parent = index.find((p) => p.id === link.parentId);
  return { id: link.id, businessName: placeName(link.regionName, parent?.regionName), products: [] };
}

export async function getPublicSitemapEntries(): Promise<{ slug: string; updatedAt: string }[]> {
  return (await getPublicDrainIndex()).map(({ slug, updatedAt }) => ({ slug, updatedAt }));
}
