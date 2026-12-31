import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicDrainPage } from "@/lib/public-landing-pages";
import { getSiteBusiness } from "@/lib/drain/business";
import { resolveSeo } from "@/lib/drain/checks";
import { limitDescription } from "@/lib/drain/seo";
import { pageFaqs } from "@/lib/drain/faqs";
import { absoluteUrl } from "@/lib/seo/site-url";
import { buildJsonLd } from "@/lib/seo/structured-data";
import { StructuredData } from "@/components/landing/StructuredData";
import { DrainPageView, buildCrumbs } from "@/components/landing/DrainPageView";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

/** 요청마다 DB를 읽는다. 관리자에서 저장하면 다음 방문부터 바로 바뀐다. */
export const dynamic = "force-dynamic";

async function load(slug: string) {
  const [found, { business }] = await Promise.all([getPublicDrainPage(slug), getSiteBusiness()]);
  if (!found) return null;
  const seo = resolveSeo(found.page, business, found.parentName);
  return { ...found, business, seo: { ...seo, description: limitDescription(seo.description) } };
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return { robots: { index: false, follow: false } };

  const { page, seo, business } = data;
  const url = absoluteUrl(`/${page.slug}`);
  const photo = page.mainImageUrl || page.cases.find((c) => c.imageUrl)?.imageUrl;
  return {
    title: { absolute: seo.title },
    description: seo.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url,
      type: "website",
      locale: "ko_KR",
      siteName: business.name,
      images: photo ? [{ url: photo }] : undefined,
    },
  };
}

export default async function PublicDrainPage({ params }: PageProps<"/[slug]">) {
  const data = await load((await params).slug);
  if (!data) notFound();

  const { page, parentName, links, business, seo } = data;
  return (
    <>
      <StructuredData
        data={buildJsonLd({
          business,
          path: `/${page.slug}`,
          title: seo.title,
          description: seo.description,
          place: seo.place,
          crumbs: buildCrumbs(page, links),
          faqs: pageFaqs(business, page.faqs),
          updatedAt: page.updatedAt,
        })}
      />
      <PageViewTracker slug={page.slug} />
      <DrainPageView page={page} parentName={parentName} links={links} business={business} />
    </>
  );
}
