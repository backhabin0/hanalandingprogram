-- =============================================================================
-- list_consultations.sql   (읽기 전용: 아무것도 바꾸지 않습니다)
--
-- 상담 기록(consultation_requests)을 건수로만 보여 줍니다.
-- 이름, 전화번호, 이메일, 메모 같은 개인정보는 보여 주지 않습니다.
-- Supabase SQL Editor에 붙여 넣고 Run을 누르면 표 하나가 나옵니다.
--
-- 구분 칸 설명
--   1_전체        : 상담 기록 전체 건수
--   2_날짜별      : 접수 날짜(한국 시간)별 건수
--   3_주소별      : 어느 페이지에서 들어왔는지별 건수
--                   예전글 = 하수구 페이지가 아닌 예전 글(복합기·CCTV 등)
--                   삭제대상 = delete_copier_cctv.sql 의 주소 3개 중 하나
--   4_연결된표    : 상담 기록을 가리키는 다른 표(외래키). 없으면 이 줄이 안 나옵니다.
--   5_이벤트      : landing_page_events(조회·전화 클릭 등 통계) 종류별 건수
--   6_이벤트주소별: 통계 기록을 주소별로 묶은 건수
-- =============================================================================
with
old_targets as (
  select unnest(array['yeongdeung-bokhapgi', 'jeonju-bokhapgi', 'jeonju-cctv']) as slug
),
pages as (
  select p.id,
         '/' || p.slug as 주소,
         coalesce(to_jsonb(p) ->> 'page_kind', 'legacy') as 종류,
         (p.slug in (select slug from old_targets)) as 삭제대상
  from public.landing_pages p
),
c as (
  select r.created_at, pg.주소, pg.종류, pg.삭제대상
  from public.consultation_requests r
  left join pages pg on pg.id = r.landing_page_id
),
e as (
  select ev.event_type, ev.created_at, pg.주소, pg.종류
  from public.landing_page_events ev
  left join pages pg on pg.id = ev.landing_page_id
)
select '1_전체' as 구분, '전체' as 항목, count(*)::text as 건수,
       min(created_at)::date::text as 첫날, max(created_at)::date::text as 마지막날
from c

union all
select '2_날짜별', (created_at at time zone 'Asia/Seoul')::date::text, count(*)::text, null, null
from c group by 2

union all
select '3_주소별',
       coalesce(주소, '(페이지 연결 끊김)') || ' / '
         || case when 주소 is null then '알 수 없음'
                 when 종류 = 'drain' then '하수구'
                 else '예전글' end
         || case when 삭제대상 then ' / 삭제대상' else '' end,
       count(*)::text, min(created_at)::date::text, max(created_at)::date::text
from c group by 2

union all
select '4_연결된표', conrelid::regclass::text || ' (' || conname || ')', null, null, null
from pg_constraint
where contype = 'f' and confrelid = 'public.consultation_requests'::regclass

union all
select '5_이벤트', event_type, count(*)::text, min(created_at)::date::text, max(created_at)::date::text
from e group by 2

union all
select '6_이벤트주소별',
       coalesce(주소, '(페이지 연결 끊김)') || ' / '
         || case when 주소 is null then '알 수 없음' when 종류 = 'drain' then '하수구' else '예전글' end,
       count(*)::text, min(created_at)::date::text, max(created_at)::date::text
from e group by 2

order by 1, 2;
