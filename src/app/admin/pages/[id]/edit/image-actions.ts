"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseError, SAFE_SAVE_ERROR_MESSAGE, logUnexpectedSaveError } from "@/lib/supabase-errors";
import { uploadImageObject } from "@/lib/storage/upload";
import { removeUploadedObject } from "@/lib/storage/asset-refs";
import { buildCaseImagePath, buildHeroPath } from "@/lib/storage/paths";

/**
 * 대표 사진과 사례 사진을 올리고 뺀다. 올린 즉시 DB에 저장된다.
 * 사진을 바꾸거나 빼도 예전 파일은 저장소에 남긴다(영구 삭제하지 않음).
 */

export interface SingleImageResult {
  error: string | null;
  url?: string | null;
}

function getFile(formData: FormData): File | null {
  const value = formData.get("file");
  return value instanceof File ? value : null;
}

function refresh(pageId: string) {
  revalidatePath(`/admin/pages/${pageId}/edit`);
  revalidatePath("/[slug]", "page");
}

export async function uploadMainImageAction(pageId: string, formData: FormData): Promise<SingleImageResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let uploadedPath: string | undefined;
  try {
    const uploaded = await uploadImageObject(supabase, "hero", getFile(formData), (ext) => buildHeroPath(pageId, ext));
    if (!uploaded.ok) return { error: uploaded.error };
    uploadedPath = uploaded.result.path;

    // 새 사진에 예전 설명이 남지 않게 설명도 비운다.
    const { data, error } = await supabase
      .from("landing_pages")
      .update({ main_image_url: uploaded.result.url, main_image_alt: null })
      .eq("id", pageId)
      .eq("page_kind", "drain")
      .select("id");
    if (error || !data?.length) {
      await removeUploadedObject(supabase, uploadedPath);
      return { error: error ? mapSupabaseError(error) : "페이지를 찾을 수 없습니다." };
    }
    refresh(pageId);
    return { error: null, url: uploaded.result.url };
  } catch (err) {
    logUnexpectedSaveError("uploadMainImageAction", err);
    if (uploadedPath) await removeUploadedObject(supabase, uploadedPath);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}

export async function removeMainImageAction(pageId: string): Promise<SingleImageResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  try {
    const { error } = await supabase
      .from("landing_pages")
      .update({ main_image_url: null, main_image_alt: null })
      .eq("id", pageId)
      .eq("page_kind", "drain");
    if (error) return { error: mapSupabaseError(error) };
    refresh(pageId);
    return { error: null, url: null };
  } catch (err) {
    logUnexpectedSaveError("removeMainImageAction", err);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}

export async function uploadCaseImageAction(pageId: string, caseId: string, formData: FormData): Promise<SingleImageResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  let uploadedPath: string | undefined;
  try {
    const uploaded = await uploadImageObject(supabase, "case", getFile(formData), (ext) =>
      buildCaseImagePath(pageId, caseId, ext)
    );
    if (!uploaded.ok) return { error: uploaded.error };
    uploadedPath = uploaded.result.path;

    const { data, error } = await supabase
      .from("landing_cases")
      .update({ image_url: uploaded.result.url, image_alt: null })
      .eq("id", caseId)
      .eq("landing_page_id", pageId)
      .select("id");
    if (error || !data?.length) {
      await removeUploadedObject(supabase, uploadedPath);
      return { error: error ? mapSupabaseError(error) : "사례를 찾을 수 없습니다." };
    }
    refresh(pageId);
    return { error: null, url: uploaded.result.url };
  } catch (err) {
    logUnexpectedSaveError("uploadCaseImageAction", err);
    if (uploadedPath) await removeUploadedObject(supabase, uploadedPath);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}

export async function removeCaseImageAction(pageId: string, caseId: string): Promise<SingleImageResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  try {
    const { error } = await supabase
      .from("landing_cases")
      .update({ image_url: null, image_alt: null })
      .eq("id", caseId)
      .eq("landing_page_id", pageId);
    if (error) return { error: mapSupabaseError(error) };
    refresh(pageId);
    return { error: null, url: null };
  } catch (err) {
    logUnexpectedSaveError("removeCaseImageAction", err);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}
