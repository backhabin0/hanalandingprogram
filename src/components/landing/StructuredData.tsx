import { safeJsonLdStringify } from "@/lib/seo/structured-data";

export function StructuredData({ data }: { data: Record<string, unknown> }) {
  // safeJsonLdStringify가 </script>, <, &를 먼저 바꾼다.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(data) }} />;
}
