-- =============================================================================
-- export_backup_copier_cctv.sql   (읽기 전용: 아무것도 바꾸지 않습니다)
--
-- 복합기·CCTV 글을 JSON 한 칸으로 내보냅니다.
-- 결과 칸을 복사해서 프로젝트 폴더에 backup_before_delete.json 으로 저장하세요.
-- 저장한 뒤 확인: npm run backup:check
--
-- 글을 지우면 딸린 표도 같이 지워지므로 딸린 표까지 모두 담습니다.
-- 전화, 주소, 카카오 주소, 대표자, 사업자번호, 이메일은 담지 않습니다.
-- 본문 속 전화번호와 이메일도 가립니다. 상담 신청 내용은 담지 않습니다.
-- =============================================================================
with words as (
  select '(복합기|복사기|프린터|토너|사무기기|bokhapgi|copier|printer|cctv|씨씨티비|dvr|nvr)'::text as re
), content as (
  select id as page_id, to_jsonb(p)::text as body from public.landing_pages p
  union all select landing_page_id, to_jsonb(x)::text from public.landing_products x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_features x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_metrics x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_specifications x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_process_steps x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_faqs x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_cases x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_company_info x
  union all select landing_page_id, to_jsonb(x)::text from public.landing_page_seo_settings x
), target as (
  select p.id from public.landing_pages p
  where coalesce(to_jsonb(p) ->> 'page_kind', 'legacy') = 'legacy'
    and exists (select 1 from content c, words w where c.page_id = p.id and c.body ~* w.re)
), raw as (
  select jsonb_build_object(
    'made_at', now(),
    'landing_pages', (select coalesce(jsonb_agg(to_jsonb(x) - 'phone' - 'address' - 'kakao_url'), '[]') from public.landing_pages x where id in (select id from target)),
    'landing_products', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_products x where landing_page_id in (select id from target)),
    'landing_features', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_features x where landing_page_id in (select id from target)),
    'landing_faqs', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_faqs x where landing_page_id in (select id from target)),
    'landing_page_seo_settings', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_page_seo_settings x where landing_page_id in (select id from target)),
    'landing_metrics', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_metrics x where landing_page_id in (select id from target)),
    'landing_specifications', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_specifications x where landing_page_id in (select id from target)),
    'landing_process_steps', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_process_steps x where landing_page_id in (select id from target)),
    'landing_cases', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_cases x where landing_page_id in (select id from target)),
    'landing_product_images', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_product_images x where landing_page_id in (select id from target)),
    'landing_gallery_images', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.landing_gallery_images x where landing_page_id in (select id from target)),
    'landing_company_info', (select coalesce(jsonb_agg(to_jsonb(x) - 'representative_name' - 'business_number' - 'email' - 'customer_center' - 'address_detail'), '[]') from public.landing_company_info x where landing_page_id in (select id from target))
  )::text as body
)
select regexp_replace(
         regexp_replace(body,
           '[[:alnum:]._%+-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)+', '(이메일 가림)', 'g'),
         '(?<![0-9a-zA-Z-])(0[0-9]{1,2}[- .]?[0-9]{3,4}[- .]?[0-9]{4}|1[0-9]{3}-[0-9]{4})(?![0-9a-zA-Z-])', '(번호 가림)', 'g'
       )::jsonb as backup
from raw;
