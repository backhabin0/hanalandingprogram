import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "미리보기", robots: { index: false, follow: false } };

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <p className="bg-slate-900 px-5 py-2 text-center text-sm text-white">미리보기입니다. 검색에 나오지 않습니다.</p>
      {children}
    </>
  );
}
