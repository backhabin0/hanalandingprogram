import { DrainPageForm } from "@/components/admin/DrainPageForm";
import { GuideSteps, SetupNotice } from "@/components/admin/GuideSteps";
import { PageHeader } from "@/components/admin/PageHeader";
import { getSiteBusiness } from "@/lib/drain/business";
import { buildTitle } from "@/lib/drain/seo";
import { getAdminDrainRows } from "@/lib/landing-pages";
import { getPublicDrainIndex } from "@/lib/public-landing-pages";
import { getSiteUrl } from "@/lib/seo/site-url";
import type { DrainPage } from "@/types/drain";

/** 지역 추가와 고치기가 같이 쓰는 화면. */
export async function PageEditor({ page, title }: { page: DrainPage | null; title: string }) {
  const { business, setupMissing } = await getSiteBusiness();
  if (setupMissing) {
    return (
      <div>
        <PageHeader title={title} />
        <SetupNotice />
      </div>
    );
  }
  const [rows, visible] = await Promise.all([getAdminDrainRows(), getPublicDrainIndex()]);
  const others = rows.filter((r) => r.id !== page?.id);
  const districts = rows.filter((r) => r.regionLevel === "district");
  const districtName = (id: string | null) => districts.find((d) => d.id === id)?.regionName;

  return (
    <div>
      <PageHeader title={title} />
      <GuideSteps />
      <DrainPageForm
        key={page?.id ?? "new"}
        page={page}
        business={business}
        districts={districts.map((d) => ({ id: d.id, name: d.regionName }))}
        dongs={others
          .filter((r) => r.regionLevel === "dong")
          .map((r) => ({ id: r.id, name: [districtName(r.parentId), r.regionName].filter(Boolean).join(" ") }))}
        otherTitles={others.map((r) => r.seoTitle ?? buildTitle(r.regionName, business.name))}
        visibleChildCount={visible.filter((p) => p.regionLevel === "dong" && p.parentId === page?.id).length}
        visible={Boolean(page && visible.some((p) => p.id === page.id))}
        siteUrl={getSiteUrl()}
      />
    </div>
  );
}
