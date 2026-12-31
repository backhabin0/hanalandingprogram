-- =============================================================================
-- delete_all_consultations.sql
--
-- ※ 되돌릴 수 없음 ※
-- 상담 접수 기록(consultation_requests)을 "전부" 영구 삭제합니다.
-- 백업 없이 전체 삭제하기로 하빈님이 확인했습니다.
--
-- 실행 방법
--   1. Supabase 대시보드 → SQL Editor 를 엽니다.
--   2. 이 파일 내용을 모두 붙여 넣고 Run 을 누릅니다.
--   3. 아래쪽 결과 표에서 "남은_건수"가 0 인지 확인합니다.
--      (삭제 전 건수는 Messages/Notices 쪽에 나옵니다.)
--
-- 지우는 것 : consultation_requests 표의 모든 줄
-- 안 건드리는 것 : landing_pages, landing_products, landing_page_events,
--                  site_business 등 다른 모든 표
-- =============================================================================
do $$
declare
  t text;
  before_count bigint;
  after_count bigint;
begin
  -- 프로젝트 확인: 표가 하나라도 없으면 아무것도 지우지 않고 멈춥니다.
  foreach t in array array['consultation_requests', 'landing_pages', 'site_business'] loop
    if to_regclass('public.' || t) is null then
      raise exception '중단: 표 %가 없습니다. 다른 프로젝트일 수 있습니다. 아무것도 지우지 않았습니다.', t;
    end if;
  end loop;

  -- 삭제 전 건수
  select count(*) into before_count from public.consultation_requests;
  raise notice '삭제 전 상담 기록: %건', before_count;

  -- 삭제: consultation_requests 표만
  delete from public.consultation_requests;

  -- 안전 확인: 남은 줄이 있으면 전부 취소합니다.
  select count(*) into after_count from public.consultation_requests;
  if after_count <> 0 then
    raise exception '중단: 삭제 뒤에도 %건이 남았습니다. 모두 취소했습니다.', after_count;
  end if;

  raise notice '삭제 완료: %건 삭제, 남은 건수 0', before_count;
end $$;

-- 삭제 뒤 남은 건수 확인 (0 이어야 합니다)
select count(*) as 남은_건수 from public.consultation_requests;
