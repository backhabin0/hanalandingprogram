-- =============================================================================
-- delete_copier_cctv.sql   (맨 마지막에, 확인한 뒤에만 실행)
--
-- 복합기·CCTV 글을 영구 삭제합니다. 되돌릴 수 없습니다.
--
-- 실행 전에 할 일
--   1. list_copier_cctv.sql 결과에서 삭제할 주소를 확인합니다.
--   2. backup_before_delete.json 을 저장하고 npm run backup:check 를 통과합니다.
--   3. 아래 target_slugs 에 주소를 맞춥니다. 지금은 공개 화면에서 확인한 3개입니다.
--   4. backup_checked 를 true 로 바꿉니다. false 이면 멈춥니다.
--
-- 같이 지워지는 것: 그 글의 서비스, 특징, FAQ, 사례, 검색 설정 등 딸린 데이터
-- 남는 것: 상담 신청과 통계 기록(글과의 연결만 끊어짐), 올린 사진 파일
-- =============================================================================
do $$
declare
  target_slugs text[] := array['yeongdeung-bokhapgi', 'jeonju-bokhapgi', 'jeonju-cctv'];
  backup_checked boolean := false;
  t text;
  n integer;
begin
  -- 프로젝트 확인
  foreach t in array array[
    'landing_pages', 'landing_products', 'landing_features', 'landing_faqs',
    'landing_page_seo_settings', 'consultation_requests', 'site_business'
  ] loop
    if to_regclass('public.' || t) is null then
      raise exception '중단: 표 %가 없습니다. 다른 프로젝트이거나 setup_drain_landing.sql을 아직 실행하지 않았습니다.', t;
    end if;
  end loop;

  select count(*) into n from public.landing_pages where slug = any(target_slugs) and page_kind = 'legacy';
  if n <> cardinality(target_slugs) then
    raise exception '중단: 대상 %개 중 %개만 예전 글로 찾았습니다. 주소를 다시 확인하세요.', cardinality(target_slugs), n;
  end if;

  select count(*) into n from public.landing_pages where slug = any(target_slugs) and status <> 'private';
  if n > 0 then
    raise exception '중단: 아직 공개 중인 글이 %개 있습니다. 비공개로 바꾼 뒤 실행하세요.', n;
  end if;

  if not backup_checked then
    raise exception '중단: 백업을 확인한 뒤 backup_checked 를 true 로 바꾸세요.';
  end if;

  delete from public.landing_pages where slug = any(target_slugs) and page_kind = 'legacy';
  get diagnostics n = row_count;
  raise notice '%개 글을 삭제했습니다.', n;
end $$;

-- 확인: 삭제한 주소가 목록에 없어야 합니다.
select slug as 주소, status as 상태, page_kind as 종류 from public.landing_pages order by page_kind, slug;
