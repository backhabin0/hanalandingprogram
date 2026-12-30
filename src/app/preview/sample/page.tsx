import { DrainPageView } from "@/components/landing/DrainPageView";
import { SAMPLE_BUSINESS, SAMPLE_PAGE, SAMPLE_PARENT_NAME } from "@/lib/drain/sample";
import type { Metadata } from "next";
import { resolveSeo } from "@/lib/drain/checks";
import { absoluteUrl } from "@/lib/seo/site-url";

const seo = resolveSeo(SAMPLE_PAGE, SAMPLE_BUSINESS, SAMPLE_PARENT_NAME);

export const metadata: Metadata = {
  title: { absolute: seo.title },
  description: seo.description,
  alternates: { canonical: absoluteUrl("/preview/sample") },
  robots: { index: false, follow: false },
};

export default function SamplePage() {
  return (
    <DrainPageView
      page={SAMPLE_PAGE}
      parentName={SAMPLE_PARENT_NAME}
      links={{ parent: null, children: [], neighbors: [], neighborsAreChosen: false }}
      business={SAMPLE_BUSINESS}
      preview
    />
  );
}
