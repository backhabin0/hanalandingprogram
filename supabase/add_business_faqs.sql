-- =============================================================================
-- add_business_faqs.sql   (칸 하나 추가: 기존 값은 지우지 않습니다)
--
-- 업체 정보(site_business)에 "공통 자주 묻는 질문" 칸(faqs)을 더합니다.
-- 이 칸에 넣은 질문은 모든 지역 페이지에 나옵니다.
-- 비어 있으면(null) 프로그램에 들어 있는 기본 질문 5개가 나옵니다.
-- 지역마다 넣은 추가 질문(landing_faqs)은 그대로 남습니다.
-- 여러 번 실행해도 괜찮습니다.
--
-- 실행 방법
--   1. Supabase 대시보드 → SQL Editor 를 엽니다.
--   2. 이 파일 내용을 모두 붙여 넣고 Run 을 누릅니다.
--   3. 맨 아래 결과에서 "칸_있음"이 true 인지 확인합니다.
--
-- 순서: add_opening_hours.sql 과 이 파일을 먼저 실행하고, 그다음에 새 코드를 배포합니다.
--       (실행 전에 배포하면 업체 정보 "저장"이 설정 안내 오류로 막힙니다.
--        손님 화면에는 기본 질문 5개가 나옵니다.)
-- =============================================================================
do $$
begin
  -- 프로젝트 확인: 필요한 표가 없으면 아무것도 바꾸지 않고 멈춥니다.
  if to_regclass('public.site_business') is null or to_regclass('public.landing_pages') is null then
    raise exception '중단: site_business 또는 landing_pages 표가 없습니다. 다른 프로젝트이거나 setup_drain_landing.sql을 아직 실행하지 않았습니다.';
  end if;
end $$;

alter table public.site_business
  add column if not exists faqs jsonb;

alter table public.site_business drop constraint if exists site_business_faqs_check;
alter table public.site_business add constraint site_business_faqs_check
  check (faqs is null or jsonb_typeof(faqs) = 'array');

-- 새 칸을 API가 바로 알아보게 합니다.
notify pgrst, 'reload schema';

-- 확인
select exists (
  select 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'site_business' and column_name = 'faqs'
) as 칸_있음;
