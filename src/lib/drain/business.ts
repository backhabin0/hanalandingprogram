import "server-only";

import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSetupMissing } from "@/lib/supabase-errors";
import type { Database } from "@/lib/supabase/database.types";
import type { SiteBusiness } from "@/types/drain";

type SiteBusinessRow = Database["public"]["Tables"]["site_business"]["Row"];

export const EMPTY_BUSINESS: SiteBusiness = {
  name: "",
  phone: "",
  address: "",
  businessHours: "",
  kakaoUrl: "",
  representativeName: "",
  businessNumber: "",
  priceBasis: "",
  services: [],
};

function mapBusinessRow(row: SiteBusinessRow): SiteBusiness {
  return {
    name: row.name ?? "",
    phone: row.phone ?? "",
    address: row.address ?? "",
    businessHours: row.business_hours ?? "",
    kakaoUrl: row.kakao_url ?? "",
    representativeName: row.representative_name ?? "",
    businessNumber: row.business_number ?? "",
    priceBasis: row.price_basis ?? "",
    services: Array.isArray(row.services)
      ? row.services.map((s) => ({ name: String(s?.name ?? ""), description: String(s?.description ?? "") }))
      : [],
  };
}

/**
 * 업체 정보는 이 함수 한 곳에서만 읽는다. 그래서 모든 페이지의 표기가 같다.
 * setup SQL을 아직 실행하지 않았으면 빈 값과 `setupMissing: true`를 돌려준다.
 */
export const getSiteBusiness = cache(async (): Promise<{ business: SiteBusiness; setupMissing: boolean }> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("site_business").select("*").eq("id", 1).maybeSingle();
  if (isSetupMissing(error)) return { business: EMPTY_BUSINESS, setupMissing: true };
  if (error) {
    console.error("[site-business] load failed:", error.code, error.message);
    throw new Error("업체 정보를 불러오지 못했습니다.");
  }
  return { business: data ? mapBusinessRow(data) : EMPTY_BUSINESS, setupMissing: false };
});
