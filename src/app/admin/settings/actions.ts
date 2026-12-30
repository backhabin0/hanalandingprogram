"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseError, SAFE_SAVE_ERROR_MESSAGE, logUnexpectedSaveError } from "@/lib/supabase-errors";
import { businessTexts, findBanned, findBlank, missingBusinessFields } from "@/lib/drain/checks";
import { isSafeHttpUrl } from "@/lib/validation";
import type { SiteBusiness } from "@/types/drain";

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const orNull = (value: string) => value || null;

export async function saveBusinessAction(raw: SiteBusiness): Promise<{ error: string | null }> {
  await requireUser();

  const business: SiteBusiness = {
    name: text(raw.name, 100),
    phone: text(raw.phone, 30),
    address: text(raw.address, 300),
    businessHours: text(raw.businessHours, 100),
    kakaoUrl: text(raw.kakaoUrl, 500),
    representativeName: text(raw.representativeName, 50),
    businessNumber: text(raw.businessNumber, 30),
    priceBasis: text(raw.priceBasis, 1000),
    services: (Array.isArray(raw.services) ? raw.services : [])
      .map((s) => ({ name: text(s?.name, 60), description: text(s?.description, 1000) }))
      .filter((s) => s.name)
      .slice(0, 30),
  };
  if (business.kakaoUrl && !isSafeHttpUrl(business.kakaoUrl)) {
    return { error: "카카오톡 주소는 https:// 로 시작해야 합니다." };
  }

  const supabase = await createSupabaseServerClient();
  try {
    // 공개 중인 페이지가 있으면 손님에게 빈칸이 보일 수 있는 저장은 막는다.
    const missing = missingBusinessFields(business);
    const badText = findBlank(businessTexts(business)) ?? findBanned(businessTexts(business));
    if (missing.length > 0 || badText || business.services.length === 0) {
      const { count, error } = await supabase
        .from("landing_pages")
        .select("id", { count: "exact", head: true })
        .eq("page_kind", "drain")
        .eq("status", "public");
      if (error) return { error: mapSupabaseError(error) };
      if ((count ?? 0) > 0) {
        const reason =
          missing.length > 0
            ? `비어 있는 칸: ${missing.join(", ")}.`
            : badText
              ? `"${badText}" 문구를 쓸 수 없습니다.`
              : "서비스가 1개 이상 있어야 합니다.";
        return { error: `공개 중인 페이지가 있어 저장하지 않았습니다. ${reason}` };
      }
    }

    const { error } = await supabase.from("site_business").upsert({
      id: 1,
      name: orNull(business.name),
      phone: orNull(business.phone),
      address: orNull(business.address),
      business_hours: orNull(business.businessHours),
      kakao_url: orNull(business.kakaoUrl),
      representative_name: orNull(business.representativeName),
      business_number: orNull(business.businessNumber),
      price_basis: orNull(business.priceBasis),
      services: business.services,
    });
    if (error) return { error: mapSupabaseError(error) };

    revalidatePath("/", "layout");
    return { error: null };
  } catch (err) {
    logUnexpectedSaveError("saveBusinessAction", err);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}
