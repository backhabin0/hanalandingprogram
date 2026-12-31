"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapSupabaseError, SAFE_SAVE_ERROR_MESSAGE, logUnexpectedSaveError } from "@/lib/supabase-errors";
import { businessTexts, findBlockedText, missingBusinessFields } from "@/lib/drain/checks";
import { checkOpeningHours } from "@/lib/drain/hours";
import { isSafeHttpUrl } from "@/lib/validation";
import type { SiteBusiness } from "@/types/drain";

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const orNull = (value: string) => value || null;

/**
 * 업체 정보 저장. 저장하면 모든 페이지에 바로 반영된다.
 * 필수값이 비었거나 쓸 수 없는 문구가 있으면 저장하지 않는다.
 */
export async function saveBusinessAction(raw: SiteBusiness): Promise<{ error: string | null }> {
  await requireUser();

  const business: SiteBusiness = {
    name: text(raw.name, 100),
    phone: text(raw.phone, 30),
    address: text(raw.address, 300),
    businessHours: text(raw.businessHours, 100),
    openingHours: null,
    kakaoUrl: text(raw.kakaoUrl, 500),
    representativeName: text(raw.representativeName, 50),
    businessNumber: text(raw.businessNumber, 30),
    priceBasis: text(raw.priceBasis, 1000),
    services: (Array.isArray(raw.services) ? raw.services : [])
      .map((s) => ({ name: text(s?.name, 60), description: text(s?.description, 1000) }))
      .filter((s) => s.name)
      .slice(0, 30),
    faqs: (Array.isArray(raw.faqs) ? raw.faqs : [])
      .map((f) => ({ question: text(f?.question, 300), answer: text(f?.answer, 3000), isActive: f?.isActive !== false }))
      .filter((f) => f.question || f.answer)
      .slice(0, 30),
  };

  // 요일별 영업시간은 서버에서 다시 검사한다. 화면을 우회해도 잘못된 시간이 저장되지 않는다.
  const hours = checkOpeningHours(raw.openingHours ?? null);
  if (hours.error) return { error: hours.error };
  business.openingHours = hours.value;

  const missing = missingBusinessFields(business);
  if (missing.length > 0) return { error: `빈칸을 채워 주세요: ${missing.join(", ")}. 저장하지 않았습니다.` };
  if (business.kakaoUrl && !isSafeHttpUrl(business.kakaoUrl)) {
    return { error: "카카오톡 주소는 https:// 로 시작해야 합니다." };
  }
  for (const [i, faq] of business.faqs.entries()) {
    if (!faq.question || !faq.answer) return { error: `공통 질문 ${i + 1}의 질문과 답을 모두 적어 주세요.` };
  }
  const blocked = findBlockedText(businessTexts(business));
  if (blocked) return { error: `${blocked} 저장하지 않았습니다.` };

  const supabase = await createSupabaseServerClient();
  try {
    const { error } = await supabase.from("site_business").upsert({
      id: 1,
      name: orNull(business.name),
      phone: orNull(business.phone),
      address: orNull(business.address),
      business_hours: orNull(business.businessHours),
      opening_hours: business.openingHours,
      kakao_url: orNull(business.kakaoUrl),
      representative_name: orNull(business.representativeName),
      business_number: orNull(business.businessNumber),
      price_basis: orNull(business.priceBasis),
      services: business.services,
      faqs: business.faqs,
    });
    if (error) return { error: mapSupabaseError(error) };

    revalidatePath("/", "layout");
    return { error: null };
  } catch (err) {
    logUnexpectedSaveError("saveBusinessAction", err);
    return { error: SAFE_SAVE_ERROR_MESSAGE };
  }
}
