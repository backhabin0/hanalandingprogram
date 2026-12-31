import type { ReactNode } from "react";
import Link from "next/link";
import { toTelHref } from "@/lib/utils";
import { TrackedLink } from "@/components/analytics/TrackedLink";
import { DEFAULT_PRICE_BASIS, NEEDS_CHECK, buildHeading, placeName } from "@/lib/drain/seo";
import { pageFaqs } from "@/lib/drain/faqs";
import type { DrainPage, SiteBusiness } from "@/types/drain";
import type { PageLinks } from "@/lib/public-landing-pages";
import type { Crumb } from "@/lib/seo/structured-data";
import { BusinessInfo, SiteFooter, SiteHeader } from "./SiteChrome";
import { ConsultationForm } from "./ConsultationForm";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="border-t border-slate-200 py-12">
      <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function RegionLinks({ title, links }: { title: string; links: { slug: string; regionName: string }[] }) {
  if (links.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {links.map((link) => (
          <li key={link.slug}>
            <Link href={`/${link.slug}`} prefetch={false} className="text-blue-800 underline underline-offset-4">
              {link.regionName} 하수구 막힘
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatMonth(value: string): string {
  const [year, month] = value.split("-");
  return year && month ? `${year}년 ${Number(month)}월` : "";
}

export function buildCrumbs(page: DrainPage, links: PageLinks): Crumb[] {
  return [
    { name: "홈", path: "/" },
    ...(links.parent ? [{ name: links.parent.regionName, path: `/${links.parent.slug}` }] : []),
    { name: page.regionName, path: `/${page.slug}` },
  ];
}

export function DrainPageView({
  page,
  parentName,
  links,
  business,
  preview = false,
}: {
  page: DrainPage;
  parentName: string | null;
  links: PageLinks;
  business: SiteBusiness;
  /** 미리보기에서는 상담 폼을 보내지 못하게 한다. */
  preview?: boolean;
}) {
  const place = placeName(page.regionName, page.regionLevel === "dong" ? parentName : null);
  const crumbs = buildCrumbs(page, links);
  const cases = page.cases.filter((c) => c.isActive);
  // 업체 정보의 공통 질문 + 이 지역 추가 질문
  const faqs = pageFaqs(business, page.faqs);
  const services = business.services.filter((s) => s.name.trim());

  return (
    <div className="bg-white text-slate-800">
      <SiteHeader business={business} slug={page.slug} />

      <main className="mx-auto max-w-3xl px-5 pb-12">
        <nav aria-label="현재 위치" className="py-4 text-sm text-slate-600">
          <ol className="flex flex-wrap gap-2">
            {crumbs.map((crumb, i) => (
              <li key={crumb.path} className="flex gap-2">
                {i > 0 && <span aria-hidden>/</span>}
                {i < crumbs.length - 1 ? (
                  <Link href={crumb.path} prefetch={false} className="underline underline-offset-4">
                    {crumb.name}
                  </Link>
                ) : (
                  <span aria-current="page">{crumb.name}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <div className="pb-12 pt-6">
          <h1 className="text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">{buildHeading(place)}</h1>
          <p className="mt-4 whitespace-pre-line text-lg leading-relaxed">
            {page.intro.trim() || `${place} 하수구 막힘과 배관 뚫음 상담을 받습니다. 막힌 위치와 증상을 알려 주세요.`}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <TrackedLink
              slug={page.slug}
              eventType="phone_click"
              href={toTelHref(business.phone)}
              className="rounded bg-blue-800 px-6 py-3 text-lg font-semibold text-white hover:bg-blue-900"
            >
              전화 {business.phone || NEEDS_CHECK}
            </TrackedLink>
            <a href="#contact" className="rounded border border-slate-400 px-6 py-3 text-lg font-semibold text-slate-800 hover:bg-slate-50">
              상담 남기기
            </a>
          </div>
          {page.mainImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- 관리자가 올린 저장소 주소라 고정된 호스트가 없다
            <img src={page.mainImageUrl} alt={page.mainImageAlt || buildHeading(place)} className="mt-8 w-full rounded" />
          )}
        </div>

        {services.length > 0 && (
          <Section id="services" title="서비스">
            <ul className="space-y-5">
              {services.map((service) => (
                <li key={service.name}>
                  <h3 className="text-lg font-semibold text-slate-900">{service.name}</h3>
                  {service.description && <p className="mt-1 whitespace-pre-line leading-relaxed">{service.description}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section id="price" title="가격 기준">
          <p className="whitespace-pre-line leading-relaxed">{business.priceBasis.trim() || DEFAULT_PRICE_BASIS}</p>
        </Section>

        {cases.length > 0 && (
          <Section id="cases" title={`${place} 작업 사례`}>
            <ul className="space-y-10">
              {cases.map((item) => (
                <li key={item.id}>
                  <h3 className="text-lg font-semibold text-slate-900">{item.title}</h3>
                  {item.caseDate && (
                    <p className="mt-1 text-sm text-slate-600">
                      <time dateTime={item.caseDate}>{formatMonth(item.caseDate)}</time>
                    </p>
                  )}
                  <p className="mt-2 whitespace-pre-line leading-relaxed">{item.description}</p>
                  {item.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- 관리자가 올린 저장소 주소라 고정된 호스트가 없다
                    <img src={item.imageUrl} alt={item.imageAlt || item.title} loading="lazy" className="mt-4 w-full rounded" />
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {faqs.length > 0 && (
          <Section id="faq" title="자주 묻는 질문">
            <dl className="space-y-6">
              {faqs.map((faq) => (
                <div key={faq.id}>
                  <dt className="text-lg font-semibold text-slate-900">{faq.question}</dt>
                  <dd className="mt-1 whitespace-pre-line leading-relaxed">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </Section>
        )}

        <Section id="area" title="출동 지역">
          <p className="whitespace-pre-line leading-relaxed">{page.arrivalNote.trim() || `${place} 지역 상담을 받습니다.`}</p>
          <RegionLinks title={`${page.regionName} 동별 안내`} links={links.children} />
          <RegionLinks
            title={links.neighborsAreChosen ? "가까운 동" : `${parentName ?? "같은 지역"}의 다른 동`}
            links={links.neighbors}
          />
        </Section>

        <Section id="business" title="업체 정보">
          <BusinessInfo business={business} />
        </Section>

        <Section id="contact" title="상담 남기기">
          <ConsultationForm slug={page.slug} disabled={preview} />
        </Section>
      </main>

      <SiteFooter business={business} />
    </div>
  );
}
