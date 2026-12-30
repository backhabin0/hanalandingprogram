import type { Metadata } from "next";
import Link from "next/link";
import { getPublicDrainIndex } from "@/lib/public-landing-pages";
import { getSiteBusiness } from "@/lib/drain/business";
import { missingBusinessFields } from "@/lib/drain/checks";
import { DEFAULT_PRICE_BASIS, buildDescription } from "@/lib/drain/seo";
import { absoluteUrl } from "@/lib/seo/site-url";
import { buildJsonLd } from "@/lib/seo/structured-data";
import { StructuredData } from "@/components/landing/StructuredData";
import { BusinessInfo, SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { toTelHref } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** 상호, 전화, 주소, 영업시간이 다 있어야 첫 화면을 검색에 올린다. */
async function load() {
  const [{ business }, index] = await Promise.all([getSiteBusiness(), getPublicDrainIndex()]);
  const districts = index.filter((p) => p.regionLevel === "district");
  const areas = districts.map((p) => p.regionName).slice(0, 2).join("·");
  return {
    business,
    index,
    districts,
    ready: missingBusinessFields(business).length === 0,
    title: `하수구 막힘·배관 뚫음 | ${business.name}`,
    description: buildDescription(areas || business.name, business),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const { ready, title, description } = await load();
  if (!ready) return { title: { absolute: "준비 중입니다" }, robots: { index: false, follow: true } };
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: absoluteUrl("/") },
    robots: { index: true, follow: true },
    openGraph: { title, description, url: absoluteUrl("/"), type: "website", locale: "ko_KR" },
  };
}

export default async function HomePage() {
  const { business, index, districts, ready, title, description } = await load();

  if (!ready) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-24">
        <h1 className="text-3xl font-bold text-slate-900">준비 중입니다</h1>
        <p className="mt-4 text-slate-700">하수구 막힘·배관 뚫음 안내 페이지를 준비하고 있습니다.</p>
      </main>
    );
  }

  const dongs = index.filter((p) => p.regionLevel === "dong");
  const orphanDongs = dongs.filter((p) => !districts.some((d) => d.id === p.parentId));
  const services = business.services.filter((s) => s.name.trim());

  return (
    <div className="bg-white text-slate-800">
      <StructuredData data={buildJsonLd({ business, path: "/", title, description })} />
      <SiteHeader business={business} />
      <main className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">하수구 막힘·배관 뚫음</h1>
        <p className="mt-4 text-lg leading-relaxed">막힌 위치와 증상을 전화로 알려 주세요.</p>
        <a href={toTelHref(business.phone)} className="mt-6 inline-block rounded bg-blue-800 px-6 py-3 text-lg font-semibold text-white hover:bg-blue-900">
          전화 {business.phone}
        </a>

        {services.length > 0 && (
          <section className="mt-12 border-t border-slate-200 pt-12">
            <h2 className="text-2xl font-bold text-slate-900">서비스</h2>
            <ul className="mt-5 space-y-5">
              {services.map((service) => (
                <li key={service.name}>
                  <h3 className="text-lg font-semibold text-slate-900">{service.name}</h3>
                  {service.description && <p className="mt-1 whitespace-pre-line leading-relaxed">{service.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-12 border-t border-slate-200 pt-12">
          <h2 className="text-2xl font-bold text-slate-900">가격 기준</h2>
          <p className="mt-5 whitespace-pre-line leading-relaxed">{business.priceBasis.trim() || DEFAULT_PRICE_BASIS}</p>
        </section>

        {index.length > 0 && (
          <section className="mt-12 border-t border-slate-200 pt-12">
            <h2 className="text-2xl font-bold text-slate-900">출동 지역</h2>
            <ul className="mt-5 space-y-6">
              {districts.map((district) => (
                <li key={district.id}>
                  <Link href={`/${district.slug}`} prefetch={false} className="text-lg font-semibold text-blue-800 underline underline-offset-4">
                    {district.regionName} 하수구 막힘
                  </Link>
                  <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                    {dongs
                      .filter((dong) => dong.parentId === district.id)
                      .map((dong) => (
                        <li key={dong.id}>
                          <Link href={`/${dong.slug}`} prefetch={false} className="text-blue-800 underline underline-offset-4">
                            {dong.regionName} 하수구 막힘
                          </Link>
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
              {orphanDongs.map((dong) => (
                <li key={dong.id}>
                  <Link href={`/${dong.slug}`} prefetch={false} className="text-blue-800 underline underline-offset-4">
                    {dong.regionName} 하수구 막힘
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-12 border-t border-slate-200 pt-12">
          <h2 className="mb-5 text-2xl font-bold text-slate-900">업체 정보</h2>
          <BusinessInfo business={business} />
        </section>
      </main>
      <SiteFooter business={business} />
    </div>
  );
}
