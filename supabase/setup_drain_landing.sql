-- =============================================================================
-- setup_drain_landing.sql   (1번째로 실행)
--
-- 하는 일
--   1. 이 프로젝트가 맞는지 확인하고, 아니면 멈춥니다.
--   2. 하수구 페이지에 필요한 저장 공간을 추가합니다.
--   3. 하수구가 아닌 예전 페이지를 모두 비공개로 바꿉니다.
-- 지우는 데이터는 없습니다. 두 번 실행해도 괜찮습니다.
--
-- 실행 방법: Supabase > SQL Editor > 전체 붙여넣기 > Run
-- 주의: 실행하는 순간 예전 페이지 주소가 닫히고 상담 접수도 멈춥니다.
-- =============================================================================
begin;

-- 1. 프로젝트 확인 ------------------------------------------------------------
-- SQL 안에서는 Supabase 프로젝트 이름을 읽을 수 없습니다.
-- 그래서 이 프로젝트에만 있는 표와 페이지 주소로 확인합니다.
do $$
declare
  t text;
  found_count integer;
begin
  foreach t in array array[
    'landing_pages', 'landing_products', 'landing_features', 'landing_faqs',
    'landing_cases', 'landing_page_seo_settings', 'consultation_requests', 'landing_page_events'
  ] loop
    if to_regclass('public.' || t) is null then
      raise exception '중단: 표 %가 없습니다. 다른 프로젝트입니다.', t;
    end if;
  end loop;

  -- site_business가 있으면 이미 이 파일을 실행한 프로젝트입니다.
  if to_regclass('public.site_business') is null then
    select count(*) into found_count from public.landing_pages
    where slug in ('yeongdeung-bokhapgi', 'jeonju-bokhapgi', 'jeonju-cctv', 'qa-template-b');
    if found_count <> 4 then
      raise exception '중단: 확인용 페이지 4개 중 %개만 있습니다. 다른 프로젝트이거나 주소가 바뀌었습니다.', found_count;
    end if;
  end if;
end $$;

-- 2. 저장 공간 추가 -----------------------------------------------------------
alter table public.landing_pages
  add column if not exists page_kind text not null default 'legacy',
  add column if not exists region_level text,
  add column if not exists region_name text,
  add column if not exists parent_page_id uuid references public.landing_pages(id) on delete set null,
  add column if not exists neighbor_page_ids uuid[] not null default '{}',
  add column if not exists arrival_note text,
  add column if not exists main_image_alt text;

alter table public.landing_pages drop constraint if exists landing_pages_page_kind_check;
alter table public.landing_pages add constraint landing_pages_page_kind_check
  check (page_kind in ('legacy', 'drain'));

alter table public.landing_pages drop constraint if exists landing_pages_region_check;
alter table public.landing_pages add constraint landing_pages_region_check
  check (page_kind = 'legacy' or (region_level in ('district', 'dong') and region_level is not null and region_name is not null));

create index if not exists idx_landing_pages_kind_status on public.landing_pages(page_kind, status);
create index if not exists idx_landing_pages_parent on public.landing_pages(parent_page_id);

alter table public.landing_cases add column if not exists image_alt text;

comment on column public.landing_pages.page_kind is 'legacy = 예전 페이지(공개 안 함), drain = 하수구 지역 페이지';

-- 업체 정보는 한 줄만 있습니다. 모든 페이지가 이 값을 같이 씁니다.
create table if not exists public.site_business (
  id smallint primary key default 1 check (id = 1),
  name text,
  phone text,
  address text,
  business_hours text,
  kakao_url text,
  representative_name text,
  business_number text,
  price_basis text,
  services jsonb not null default '[]'::jsonb check (jsonb_typeof(services) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.site_business (id) values (1) on conflict (id) do nothing;

drop trigger if exists trg_site_business_updated_at on public.site_business;
create trigger trg_site_business_updated_at
  before update on public.site_business
  for each row execute function public.set_updated_at();

alter table public.site_business enable row level security;
drop policy if exists "Anyone can read site business" on public.site_business;
create policy "Anyone can read site business"
  on public.site_business for select to anon, authenticated using (true);
drop policy if exists "Authenticated can insert site business" on public.site_business;
create policy "Authenticated can insert site business"
  on public.site_business for insert to authenticated with check (true);
drop policy if exists "Authenticated can update site business" on public.site_business;
create policy "Authenticated can update site business"
  on public.site_business for update to authenticated using (true) with check (true);

revoke all on public.site_business from anon, authenticated;
grant select on public.site_business to anon, authenticated;
grant insert, update on public.site_business to authenticated;

-- 3. 하수구가 아닌 페이지 비공개 처리 (삭제 아님) ------------------------------
update public.landing_pages
set status = 'private'
where page_kind = 'legacy' and status = 'public';

commit;

-- API가 새 칸을 바로 알아보게 합니다.
notify pgrst, 'reload schema';

-- 확인: "공개" 줄이 하나도 없어야 합니다. (하수구 페이지를 만들기 전 기준)
select slug as 주소,
       case status when 'public' then '공개' else '비공개' end as 상태,
       case page_kind when 'drain' then '하수구' else '예전 글' end as 종류
from public.landing_pages
order by page_kind, slug;
