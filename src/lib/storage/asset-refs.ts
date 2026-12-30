import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { LANDING_ASSETS_BUCKET } from "./paths";

/**
 * 방금 올린 사진을 DB에 저장하지 못했을 때만 그 파일을 되돌린다.
 * 이미 쓰던 사진 파일은 지우지 않는다(교체하거나 빼도 저장소에는 남는다).
 */
export async function removeUploadedObject(supabase: SupabaseClient<Database>, path: string): Promise<void> {
  try {
    const { error } = await supabase.storage.from(LANDING_ASSETS_BUCKET).remove([path]);
    if (error) console.error("[asset-refs] rollback removal failed:", error.message);
  } catch (err) {
    console.error("[asset-refs] unexpected error during rollback:", err);
  }
}
