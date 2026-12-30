-- =============================================================================
-- list_copier_cctv.sql   (읽기 전용: 아무것도 바꾸지 않습니다)
--
-- 공개, 비공개와 상관없이 모든 예전 글을 찾아 주소와 상태를 보여 줍니다.
-- "복합기_CCTV" 칸이 "예"인 글이 삭제 후보입니다.
-- 이 DB에는 "초안" 상태가 따로 없습니다. 초안도 "비공개"로 저장됩니다.
-- =============================================================================
with words as (
  select '(복합기|복사기|프린터|토너|사무기기|bokhapgi|copier|printer|cctv|씨씨티비|dvr|nvr)'::text as re
), content as (
  select id as page_id, '기본 글' as place, to_jsonb(p)::text as body from public.landing_pages p
  union all select landing_page_id, '서비스', to_jsonb(x)::text from public.landing_products x
  union all select landing_page_id, '특징', to_jsonb(x)::text from public.landing_features x
  union all select landing_page_id, '숫자 실적', to_jsonb(x)::text from public.landing_metrics x
  union all select landing_page_id, '사양', to_jsonb(x)::text from public.landing_specifications x
  union all select landing_page_id, '진행 순서', to_jsonb(x)::text from public.landing_process_steps x
  union all select landing_page_id, 'FAQ', to_jsonb(x)::text from public.landing_faqs x
  union all select landing_page_id, '사례', to_jsonb(x)::text from public.landing_cases x
  union all select landing_page_id, '회사 정보', to_jsonb(x)::text from public.landing_company_info x
  union all select landing_page_id, '검색 설정', to_jsonb(x)::text from public.landing_page_seo_settings x
), hits as (
  select page_id, string_agg(distinct place, ', ') as places
  from content, words where body ~* words.re group by page_id
)
select '/' || p.slug as 주소,
       case p.status when 'public' then '공개' else '비공개' end as 상태,
       case when h.page_id is null then '아니오' else '예' end as 복합기_CCTV,
       coalesce(h.places, '-') as 찾은_곳,
       p.title as 제목,
       p.created_at::date as 만든_날
from public.landing_pages p
left join hits h on h.page_id = p.id
where coalesce(to_jsonb(p) ->> 'page_kind', 'legacy') = 'legacy'
order by (h.page_id is not null) desc, p.status desc, p.slug;
