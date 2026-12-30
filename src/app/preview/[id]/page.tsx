import { notFound } from "next/navigation";
import { DrainPageView } from "@/components/landing/DrainPageView";
import { requireUser } from "@/lib/auth";
import { getSiteBusiness } from "@/lib/drain/business";
import { getAdminDrainPage, getAdminDrainRows } from "@/lib/landing-pages";
import { buildPageLinks, getPublicDrainIndex } from "@/lib/public-landing-pages";

/** 저장한 글을 공개 전에 관리자만 보는 화면. */
export default async function DraftPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const { business, setupMissing } = await getSiteBusiness();
  if (setupMissing || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [page, rows, index] = await Promise.all([getAdminDrainPage(id), getAdminDrainRows(), getPublicDrainIndex()]);
  if (!page) notFound();

  return (
    <DrainPageView
      page={page}
      parentName={rows.find((r) => r.id === page.parentId)?.regionName ?? null}
      links={buildPageLinks(page, index)}
      business={business}
      preview
    />
  );
}
