import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/site-url";
import { getPublicSitemapEntries } from "@/lib/public-landing-pages";
import { getSiteBusiness } from "@/lib/drain/business";
import { missingBusinessFields } from "@/lib/drain/checks";

/**
 * /sitemap.xml. 요청마다 만들기 때문에 공개·비공개를 바꾸면 바로 반영된다.
 * 손님에게 보이는 페이지만 넣는다(`getPublicDrainIndex`와 같은 목록).
 * DB를 못 읽으면 오류를 그대로 낸다. 빈 sitemap을 정상처럼 내보내면
 * 검색 로봇이 페이지가 모두 없어진 것으로 볼 수 있다.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const [entries, { business }] = await Promise.all([getPublicSitemapEntries(), getSiteBusiness()]);
  return [
    ...(missingBusinessFields(business).length === 0 ? [{ url: baseUrl }] : []),
    ...entries.map((entry) => ({ url: `${baseUrl}/${entry.slug}`, lastModified: new Date(entry.updatedAt) })),
  ];
}
