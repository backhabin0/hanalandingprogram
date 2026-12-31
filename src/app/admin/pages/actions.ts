"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SETUP_MISSING_MESSAGE, mapSupabaseError, SAFE_SAVE_ERROR_MESSAGE, logUnexpectedSaveError } from "@/lib/supabase-errors";
import { getAdminDrainPage, getAdminDrainRows } from "@/lib/landing-pages";
import { getPublicDrainIndex, getPublicSitemapEntries } from "@/lib/public-landing-pages";
import { getSiteBusiness } from "@/lib/drain/business";
import { findBlockedText, missingBusinessFields, pageTexts, resolveSeo } from "@/lib/drain/checks";
import { buildHeading } from "@/lib/drain/seo";
import { validateSlug } from "@/lib/slug";
import type { DrainPage, DrainPageInput } from "@/types/drain";

export interface SavePageResult {
  error: string | null;
  page?: DrainPage;
}

const MAX = {
  regionName: 30,
  arrivalNote: 500,
  intro: 1000,
  seoTitle: 100,
  seoDescription: 300,
  imageAlt: 200,
  caseTitle: 150,
  caseDescription: 3000,
  question: 300,
  answer: 3000,
  rows: 100,
} as const;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const orNull = (value: string) => value || null;

/** 화면에서 온 값을 그대로 믿지 않고 다시 다듬는다. */
function cleanInput(raw: DrainPageInput): DrainPageInput {
  const manual = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() || null : null);
  return {
    slug: text(raw.slug),
    regionLevel: raw.regionLevel === "district" ? "district" : "dong",
    regionName: text(raw.regionName),
    parentId: raw.regionLevel === "dong" && UUID.test(raw.parentId ?? "") ? raw.parentId : null,
    neighborIds:
      raw.regionLevel === "dong" && Array.isArray(raw.neighborIds) ? raw.neighborIds.filter((id) => UUID.test(id)) : [],
    arrivalNote: text(raw.arrivalNote),
    intro: text(raw.intro),
    seoTitle: manual(raw.seoTitle),
    seoDescription: manual(raw.seoDescription),
    mainImageUrl: text(raw.mainImageUrl),
    mainImageAlt: text(raw.mainImageAlt),
    cases: (Array.isArray(raw.cases) ? raw.cases : [])
      .map((c) => ({
        id: UUID.test(c.id ?? "") ? c.id : undefined,
        title: text(c.title),
        description: text(c.description),
        caseDate: text(c.caseDate),
        imageUrl: text(c.imageUrl),
        imageAlt: text(c.imageAlt),
        isActive: Boolean(c.isActive),
      }))
      .filter((c) => c.id || c.title || c.description),
    faqs: (Array.isArray(raw.faqs) ? raw.faqs : [])
      .map((f) => ({
        id: UUID.test(f.id ?? "") ? f.id : undefined,
        question: text(f.question),
        answer: text(f.answer),
        isActive: Boolean(f.isActive),
      }))
      .filter((f) => f.id || f.question || f.answer),
  };
}

function findInputError(input: DrainPageInput): string | null {
  if (!input.regionName) return "지역 이름을 입력해 주세요.";
  if (input.regionName.length > MAX.regionName) return `지역 이름은 ${MAX.regionName}자 이하로 적어 주세요.`;
  if (input.regionLevel === "dong" && !input.parentId) return "이 동이 속한 시·구를 골라 주세요.";
  if (input.arrivalNote.length > MAX.arrivalNote) return `출동 안내는 ${MAX.arrivalNote}자 이하로 적어 주세요.`;
  if (input.intro.length > MAX.intro) return `지역 소개 글은 ${MAX.intro}자 이하로 적어 주세요.`;
  if ((input.seoTitle ?? "").length > MAX.seoTitle) return `검색 제목은 ${MAX.seoTitle}자 이하로 적어 주세요.`;
  if ((input.seoDescription ?? "").length > MAX.seoDescription) return "검색 설명이 너무 깁니다. 80~120자로 줄여 주세요.";
  if (input.mainImageAlt.length > MAX.imageAlt) return `사진 설명은 ${MAX.imageAlt}자 이하로 적어 주세요.`;
  if (input.cases.length > MAX.rows || input.faqs.length > MAX.rows) return `사례와 질문은 각각 ${MAX.rows}개까지 넣을 수 있습니다.`;

  for (const [i, c] of input.cases.entries()) {
    const name = `사례 ${i + 1}`;
    if (!c.title || !c.description) return `${name}의 제목과 작업 내용을 모두 적어 주세요.`;
    if (c.title.length > MAX.caseTitle) return `${name}의 제목은 ${MAX.caseTitle}자 이하로 적어 주세요.`;
    if (c.description.length > MAX.caseDescription) return `${name}의 내용은 ${MAX.caseDescription}자 이하로 적어 주세요.`;
    if (c.imageAlt.length > MAX.imageAlt) return `${name}의 사진 설명은 ${MAX.imageAlt}자 이하로 적어 주세요.`;
    if (c.caseDate && !DATE.test(c.caseDate)) return `${name}의 날짜를 다시 확인해 주세요.`;
  }
  for (const [i, f] of input.faqs.entries()) {
    const name = `질문 ${i + 1}`;
    if (!f.question || !f.answer) return `${name}의 질문과 답을 모두 적어 주세요.`;
    if (f.question.length > MAX.question) return `${name}은 ${MAX.question}자 이하로 적어 주세요.`;
    if (f.answer.length > MAX.answer) return `${name}의 답은 ${MAX.answer}자 이하로 적어 주세요.`;
  }
  return null;
}

function refreshSite(id?: string) {
  revalidatePath("/");
  revalidatePath("/[slug]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin");
  revalidatePath("/admin/pages");
  if (id) revalidatePath(`/admin/pages/${id}/edit`);
}

/**
 * 지역 페이지 하나를 저장한다(id가 null이면 새로 만든다).
 *
 * - 저장하면 바로 손님 화면에 반영된다. 따로 "공개" 단계가 없다.
 *   단, 사례가 없는 동은 페이지가 생기지 않는다(`getPublicDrainIndex`).
 * - 업체 필수값이 비었거나 쓸 수 없는 문구가 있으면 저장하지 않는다.
 * - "숨기기"한 지역은 저장해도 숨김 그대로 둔다.
 * - 사례는 지우지 않는다. 화면에서 숨긴 것은 "숨김"으로만 저장된다.
 */
export async function savePageAction(id: string | null, raw: DrainPageInput): Promise<SavePageResult> {
  await requireUser();
  if (id !== null && !UUID.test(id)) return { error: "페이지를 찾을 수 없습니다." };

  const input = cleanInput(raw);
  const inputError = findInputError(input);
  if (inputError) return { error: inputError };

  const supabase = await createSupabaseServerClient();
  try {
    const { business, setupMissing } = await getSiteBusiness();
    if (setupMissing) return { error: SETUP_MISSING_MESSAGE };
    const rows = await getAdminDrainRows();

    const current = id ? rows.find((r) => r.id === id) : undefined;
    if (id && !current) return { error: "페이지를 찾을 수 없습니다." };
    // 주소와 종류는 만든 뒤에 바꾸지 않는다. 바꾸면 예전 주소가 끊긴다.
    if (current) {
      input.slug = current.slug;
      input.regionLevel = current.regionLevel;
    } else {
      const slugError = validateSlug(input.slug);
      if (slugError) return { error: slugError };
    }

    const parent = input.parentId ? rows.find((r) => r.id === input.parentId && r.regionLevel === "district") : undefined;
    if (input.regionLevel === "dong" && !parent) return { error: "이 동이 속한 시·구를 골라 주세요." };
    const parentName = parent?.regionName ?? null;
    const dongIds = new Set(rows.filter((r) => r.regionLevel === "dong" && r.id !== id).map((r) => r.id));
    input.neighborIds = input.neighborIds.filter((n) => dongIds.has(n));

    const missing = missingBusinessFields(business);
    if (missing.length > 0) return { error: `업체 정보를 먼저 채워 주세요: ${missing.join(", ")}. 저장하지 않았습니다.` };

    const seo = resolveSeo(input, business, parentName);
    const blocked = findBlockedText(pageTexts(input, seo));
    if (blocked) return { error: `${blocked} 저장하지 않았습니다.` };

    const fields = {
      page_kind: "drain",
      region_level: input.regionLevel,
      region_name: input.regionName,
      parent_page_id: input.parentId,
      neighbor_page_ids: input.neighborIds,
      // 동 페이지에는 시·구 이름을 같이 적어 둔다.
      region: parentName,
      // 상담·통계 목록에서 어느 지역인지 보이게 하는 이름.
      business_name: seo.place,
      title: seo.title,
      hero_title: buildHeading(seo.place),
      industry: "하수구 막힘·배관 뚫음",
      arrival_note: orNull(input.arrivalNote),
      description: orNull(input.intro),
      main_image_alt: orNull(input.mainImageAlt),
    };

    let pageId = id;
    if (pageId) {
      const { error } = await supabase.from("landing_pages").update(fields).eq("id", pageId).eq("page_kind", "drain");
      if (error) return { error: mapSupabaseError(error) };
    } else {
      const { data, error } = await supabase
        .from("landing_pages")
        // 새 지역은 저장하면 바로 보인다. 사례가 없으면 페이지는 아직 생기지 않는다.
        .insert({ ...fields, slug: input.slug, status: "public" })
        .select("id")
        .single();
      if (error) {
        return { error: error.code === "23505" ? "이미 쓰고 있는 페이지 주소입니다. 다른 주소를 적어 주세요." : mapSupabaseError(error) };
      }
      pageId = data.id;
    }

    const partial = (message: string): SavePageResult => ({
      error: id ? message : `페이지는 만들었지만 일부가 저장되지 않았습니다. 목록에서 열어 다시 저장해 주세요. ${message}`,
    });

    const { error: seoError } = await supabase.from("landing_page_seo_settings").upsert(
      { landing_page_id: pageId, seo_title: input.seoTitle, seo_description: input.seoDescription, seo_noindex: false },
      { onConflict: "landing_page_id" }
    );
    if (seoError) return partial(mapSupabaseError(seoError));

    for (const [index, item] of input.cases.entries()) {
      // 사진 주소는 사진 올리기에서만 바뀐다.
      const row = {
        title: item.title,
        description: item.description,
        region: seo.place,
        case_date: orNull(item.caseDate),
        image_alt: orNull(item.imageAlt),
        is_active: item.isActive,
        sort_order: index,
      };
      const { error } = item.id
        ? await supabase.from("landing_cases").update(row).eq("id", item.id).eq("landing_page_id", pageId)
        : await supabase.from("landing_cases").insert({ ...row, landing_page_id: pageId });
      if (error) return partial(mapSupabaseError(error));
    }

    for (const [index, item] of input.faqs.entries()) {
      const row = { question: item.question, answer: item.answer, is_active: item.isActive, sort_order: index };
      const { error } = item.id
        ? await supabase.from("landing_faqs").update(row).eq("id", item.id).eq("landing_page_id", pageId)
        : await supabase.from("landing_faqs").insert({ ...row, landing_page_id: pageId });
      if (error) return partial(mapSupabaseError(error));
    }

    // 시·구 이름을 바꾸면 하위 동에 적어 둔 이름도 맞춘다.
    if (current && input.regionLevel === "district" && current.regionName !== input.regionName) {
      for (const child of rows.filter((r) => r.parentId === pageId)) {
        const place = `${input.regionName} ${child.regionName}`;
        const { error } = await supabase
          .from("landing_pages")
          .update({ region: input.regionName, business_name: place, hero_title: buildHeading(place) })
          .eq("id", child.id);
        if (error) return partial(mapSupabaseError(error));
      }
    }

    refreshSite(pageId);
    const page = await getAdminDrainPage(pageId);
    return page ? { error: null, page } : { error: SAFE_SAVE_ERROR_MESSAGE };
  } catch (err) {
    logUnexpectedSaveError("savePageAction", err);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}

/**
 * 지역 숨기기와 다시 보이기. 지우지 않는다.
 * 숨기면 손님 화면, 내부 링크, sitemap에서 모두 빠진다.
 * 다시 보이게 할 때는 저장할 때와 같은 규칙으로 한 번 더 확인한다.
 */
export async function setPageHiddenAction(id: string, hidden: boolean): Promise<{ error: string | null }> {
  await requireUser();
  if (!UUID.test(id)) return { error: "페이지를 찾을 수 없습니다." };
  const supabase = await createSupabaseServerClient();
  try {
    if (!hidden) {
      const [page, rows, { business }] = await Promise.all([getAdminDrainPage(id), getAdminDrainRows(), getSiteBusiness()]);
      if (!page) return { error: "하수구 지역 페이지만 다시 보이게 할 수 있습니다." };
      const missing = missingBusinessFields(business);
      if (missing.length > 0) return { error: `업체 정보를 먼저 채워 주세요: ${missing.join(", ")}.` };
      const parentName = rows.find((r) => r.id === page.parentId)?.regionName ?? null;
      const blocked = findBlockedText(pageTexts(page, resolveSeo(page, business, parentName)));
      if (blocked) return { error: `${blocked} 고친 뒤에 다시 눌러 주세요.` };
    }
    const query = supabase.from("landing_pages").update({ status: hidden ? "private" : "public" }).eq("id", id);
    const { error } = hidden ? await query : await query.eq("page_kind", "drain");
    if (error) return { error: mapSupabaseError(error) };
    refreshSite(id);
    return { error: null };
  } catch (err) {
    logUnexpectedSaveError("setPageHiddenAction", err);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}

export interface SiteCheckResult {
  error: string | null;
  pageVisible: boolean;
  inSitemap: boolean;
}

/** 저장한 뒤 "지금 손님에게 보이는지"를 DB에서 다시 읽어 확인한다. */
export async function checkSiteAction(slug: string): Promise<SiteCheckResult> {
  await requireUser();
  try {
    const [index, sitemap] = await Promise.all([getPublicDrainIndex(), getPublicSitemapEntries()]);
    return {
      error: null,
      pageVisible: index.some((p) => p.slug === slug),
      inSitemap: sitemap.some((p) => p.slug === slug),
    };
  } catch (err) {
    logUnexpectedSaveError("checkSiteAction", err);
    return { error: "확인하지 못했습니다. 잠시 후 다시 눌러 주세요.", pageVisible: false, inSitemap: false };
  }
}
