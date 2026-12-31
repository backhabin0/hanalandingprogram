import Link from "next/link";
import { PageHeader } from "@/components/admin/PageHeader";
import { Card, StatCard } from "@/components/admin/Card";
import { ConsultationStatusBadge } from "@/components/admin/StatusBadge";
import { GuideSteps, SetupNotice } from "@/components/admin/GuideSteps";
import { getSiteBusiness } from "@/lib/drain/business";
import { missingBusinessFields } from "@/lib/drain/checks";
import { getAdminDrainRows } from "@/lib/landing-pages";
import { getPublicDrainIndex } from "@/lib/public-landing-pages";
import { getConsultationStatusCounts, getRecentConsultationRequests } from "@/lib/consultation-admin";
import { INQUIRY_TYPE_LABEL } from "@/lib/consultation-requests";
import { getRecentPageViewCount } from "@/lib/analytics-admin";

export default async function AdminDashboardPage() {
  const { business, setupMissing } = await getSiteBusiness();
  const [rows, visible, counts, recent, views] = await Promise.all([
    setupMissing ? [] : getAdminDrainRows(),
    setupMissing ? [] : getPublicDrainIndex(),
    getConsultationStatusCounts(),
    getRecentConsultationRequests(5),
    getRecentPageViewCount(),
  ]);
  const missing = missingBusinessFields(business);
  const hiddenCount = rows.filter((p) => p.status !== "public").length;

  return (
    <div>
      <PageHeader
        title="처음 화면"
        actions={
          <Link href="/admin/pages/new" className="rounded bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white">
            지역 추가
          </Link>
        }
      />
      {setupMissing ? (
        <div className="mb-6">
          <SetupNotice />
        </div>
      ) : (
        <GuideSteps />
      )}
      {!setupMissing && missing.length > 0 && (
        <p className="mb-6 text-sm text-red-700">
          업체 정보에 빈칸이 있습니다: {missing.join(", ")}.{" "}
          <Link href="/admin/settings" className="underline underline-offset-4">
            채우러 가기
          </Link>
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="보이는 지역" value={visible.length} description={`전체 ${rows.length}개`} />
        <StatCard label="숨긴 지역" value={hiddenCount} />
        <StatCard label="새 상담" value={counts.new} description={`전체 ${counts.total}건`} />
        <StatCard label="최근 7일 조회수" value={views.toLocaleString()} />
      </div>

      <div className="mt-6">
        <Card padded={false}>
          <div className="flex items-center justify-between px-6 pt-6">
            <h2 className="text-base font-semibold text-slate-900">최근 상담</h2>
            <Link href="/admin/consultations" className="text-sm font-medium text-blue-800 underline underline-offset-4">
              전체 보기
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-600">아직 접수된 상담이 없습니다.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {recent.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/consultations/${c.id}`} className="block px-6 py-3 hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-slate-900">{c.name}</p>
                      <ConsultationStatusBadge status={c.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {INQUIRY_TYPE_LABEL[c.inquiryType]}, {c.businessName ?? "삭제된 페이지"}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
