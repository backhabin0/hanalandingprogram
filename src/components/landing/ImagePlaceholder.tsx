"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** 관리자 화면의 사진 칸. 사진이 없거나 열리지 않으면 글자를 보여 준다. */
export function ImagePlaceholder({
  label,
  ratio = "aspect-[4/3]",
  className,
  src,
}: {
  label: string;
  ratio?: string;
  className?: string;
  src?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (src && src !== failedSrc) {
    return (
      <div className={cn("w-full overflow-hidden rounded", ratio, className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 관리자가 올린 저장소 주소라 고정된 호스트가 없다 */}
        <img src={src} alt={label} className="h-full w-full object-cover" onError={() => setFailedSrc(src)} />
      </div>
    );
  }
  return (
    <div className={cn("flex w-full items-center justify-center rounded bg-slate-100 text-slate-600", ratio, className)}>
      <span className="px-4 text-center text-sm">{label}</span>
    </div>
  );
}
