import { notFound } from "next/navigation";
import { getSiteBusiness } from "@/lib/drain/business";
import { getAdminDrainPage } from "@/lib/landing-pages";
import { PageEditor } from "../../PageEditor";

export default async function EditRegionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { setupMissing } = await getSiteBusiness();
  if (setupMissing) return <PageEditor page={null} title="지역 페이지" />;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const page = await getAdminDrainPage(id);
  if (!page) notFound();
  return <PageEditor page={page} title={`${page.regionName} 페이지`} />;
}
