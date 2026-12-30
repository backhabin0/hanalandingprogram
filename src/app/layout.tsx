import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getSiteUrl } from "@/lib/seo/site-url";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Google/Naver site ownership verification. Both are plain public meta tag
// values (not secrets) but stay server-only env vars regardless — nothing
// here needs NEXT_PUBLIC_ exposure to client JS, only to appear in the
// server-rendered <head>. Unset in an environment (e.g. local dev) means no
// verification meta at all, never an empty/placeholder tag.
const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();
const naverSiteVerification = process.env.NAVER_SITE_VERIFICATION?.trim();

const verification: Metadata["verification"] | undefined =
  googleSiteVerification || naverSiteVerification
    ? {
        ...(googleSiteVerification ? { google: googleSiteVerification } : {}),
        ...(naverSiteVerification ? { other: { "naver-site-verification": naverSiteVerification } } : {}),
      }
    : undefined;

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "하수구 막힘·배관 뚫음",
    template: "%s",
  },
  description:
    "하수구 막힘·배관 뚫음 안내 페이지",
  verification,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
