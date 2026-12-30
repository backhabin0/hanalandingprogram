import { PageHeader } from "@/components/admin/PageHeader";
import { SetupNotice } from "@/components/admin/GuideSteps";
import { getSiteBusiness } from "@/lib/drain/business";
import { BusinessForm } from "./BusinessForm";

export default async function SettingsPage() {
  const { business, setupMissing } = await getSiteBusiness();
  return (
    <div>
      <PageHeader title="업체 정보" description="상호, 전화, 주소, 영업시간은 이 화면에서만 고칩니다." />
      {setupMissing ? <SetupNotice /> : <BusinessForm initial={business} />}
    </div>
  );
}
