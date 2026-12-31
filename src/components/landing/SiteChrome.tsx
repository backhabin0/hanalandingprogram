import Link from "next/link";
import { toTelHref } from "@/lib/utils";
import { NEEDS_CHECK } from "@/lib/drain/seo";
import { businessHoursText } from "@/lib/drain/hours";
import { TrackedLink } from "@/components/analytics/TrackedLink";
import type { SiteBusiness } from "@/types/drain";

/** slug가 없으면(첫 화면) 전화 클릭을 기록하지 않는다. */
function PhoneLink({ business, slug, className }: { business: SiteBusiness; slug?: string; className?: string }) {
  const label = business.phone || NEEDS_CHECK;
  const href = toTelHref(business.phone);
  return slug ? (
    <TrackedLink slug={slug} eventType="phone_click" href={href} className={className}>
      {label}
    </TrackedLink>
  ) : (
    <a href={href} className={className}>
      {label}
    </a>
  );
}

export function SiteHeader({ business, slug }: { business: SiteBusiness; slug?: string }) {
  return (
    <header className="border-b border-slate-200">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4">
        <Link href="/" prefetch={false} className="text-lg font-bold text-slate-900">
          {business.name || NEEDS_CHECK}
        </Link>
        <PhoneLink business={business} slug={slug} className="font-semibold text-blue-800" />
      </div>
    </header>
  );
}

/** 상호, 전화, 주소, 영업시간을 보여 주는 유일한 곳. */
export function BusinessInfo({ business }: { business: SiteBusiness }) {
  const rows: [string, string][] = [
    ["상호", business.name || NEEDS_CHECK],
    ["전화", business.phone || NEEDS_CHECK],
    ["주소", business.address || NEEDS_CHECK],
    ["영업시간", businessHoursText(business) || NEEDS_CHECK],
    ["대표", business.representativeName],
    ["사업자등록번호", business.businessNumber],
  ];
  return (
    <>
      <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-slate-600">{label}</dt>
              <dd className="font-medium text-slate-900">{value}</dd>
            </div>
          ))}
      </dl>
      {business.kakaoUrl && (
        <p className="mt-4">
          <a href={business.kakaoUrl} target="_blank" rel="noopener noreferrer" className="text-blue-800 underline underline-offset-4">
            카카오톡으로 문의
          </a>
        </p>
      )}
    </>
  );
}

export function SiteFooter({ business }: { business: SiteBusiness }) {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <p className="mx-auto max-w-3xl px-5 py-8 text-sm text-slate-600">{business.name || NEEDS_CHECK}</p>
    </footer>
  );
}
