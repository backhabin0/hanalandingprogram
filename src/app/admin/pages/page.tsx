import Link from "next/link";
import { PageHeader } from "@/components/admin/PageHeader";
import { Card } from "@/components/admin/Card";
import { PageStatusBadge } from "@/components/admin/StatusBadge";
import { GuideSteps, SetupNotice } from "@/components/admin/GuideSteps";
import { getSiteBusiness } from "@/lib/drain/business";
import { getAdminDrainRows, getLegacyRows, type AdminDrainRow } from "@/lib/landing-pages";
import { getPublicDrainIndex } from "@/lib/public-landing-pages";
import { UnpublishButton } from "./UnpublishButton";

export default async function PagesListPage() {
  const { setupMissing } = await getSiteBusiness();
  if (setupMissing) {
    return (
      <div>
        <PageHeader title="지역 페이지" />
        <SetupNotice />
      </div>
    );
  }

  const [rows, legacy, visible] = await Promise.all([getAdminDrainRows(), getLegacyRows(), getPublicDrainIndex()]);
  const visibleIds = new Set(visible.map((p) => p.id));
  const districts = rows.filter((r) => r.regionLevel === "district");
  const districtIds = new Set(districts.map((d) => d.id));
  // 시·구 바로 아래에 그 시·구의 동을 놓는다.
  const ordered: AdminDrainRow[] = [
    ...districts.flatMap((d) => [d, ...rows.filter((r) => r.regionLevel === "dong" && r.parentId === d.id)]),
    ...rows.filter((r) => r.regionLevel === "dong" && !districtIds.has(r.parentId ?? "")),
  ];
  const publicCount = rows.filter((r) => r.status === "public").length;

  return (
    <div>
      <PageHeader
        title="지역 페이지"
        description={`공개 ${publicCount}개, 비공개 ${rows.length - publicCount}개`}
        actions={
          <Link href="/admin/pages/new" className="rounded bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white">
            지역 추가
          </Link>
        }
      />
      <GuideSteps />

      <Card padded={false}>
        {ordered.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-600">아직 지역이 없습니다. 시·구를 먼저 추가한 뒤 동을 추가해 주세요.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-600">
                  <th className="px-6 py-3 font-medium">지역</th>
                  <th className="px-6 py-3 font-medium">주소</th>
                  <th className="px-6 py-3 font-medium">상태</th>
                  <th className="px-6 py-3 font-medium">할 일</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ordered.map((row) => (
                  <tr key={row.id}>
                    <td className={row.regionLevel === "dong" ? "py-3 pl-12 pr-6" : "px-6 py-3 font-semibold"}>
                      <Link href={`/admin/pages/${row.id}/edit`} className="text-slate-900 underline underline-offset-4">
                        {row.regionName}
                      </Link>
                    </td>
                    <td className="px-6 py-3 text-slate-600">/{row.slug}</td>
                    <td className="px-6 py-3">
                      <PageStatusBadge status={row.status} />
                      {row.status === "public" && !visibleIds.has(row.id) && (
                        <p className="mt-1 text-red-700">사례가 없어 손님에게 보이지 않습니다. 사례를 먼저 추가하세요.</p>
                      )}
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <Link href={`/admin/pages/${row.id}/edit`} className="text-blue-800 underline underline-offset-4">
                          고치기
                        </Link>
                        {row.status === "public" && <UnpublishButton id={row.id} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {legacy.length > 0 && (
        <section className="mt-8">
          <h2 className="text-base font-semibold text-slate-900">보관 중인 예전 글</h2>
          <p className="mt-1 text-sm text-slate-600">하수구 글이 아니어서 손님에게 보이지 않습니다. 여기에서 공개하거나 지울 수 없습니다.</p>
          <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-sm">
            {legacy.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-4 px-6 py-3">
                <span className="text-slate-900">{row.name}</span>
                <span className="text-slate-600">/{row.slug}</span>
                <PageStatusBadge status={row.status} />
                {row.status === "public" && <UnpublishButton id={row.id} />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
