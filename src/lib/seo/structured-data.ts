import type { DrainFaq, SiteBusiness } from "@/types/drain";
import { absoluteUrl } from "./site-url";
import { openingHoursSpecification, openingHoursStrings } from "@/lib/drain/hours";

type Node = Record<string, unknown>;

/** `</script>` 같은 글자가 들어와도 스크립트가 깨지지 않게 바꾼다. */
export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

const businessId = () => `${absoluteUrl("/")}#business`;

/** 업체 정보는 모든 페이지에서 같은 @id와 같은 표기를 쓴다. */
export function buildPlumberNode(business: SiteBusiness): Node {
  return {
    "@type": "Plumber",
    "@id": businessId(),
    name: business.name,
    telephone: business.phone,
    url: absoluteUrl("/"),
    address: { "@type": "PostalAddress", streetAddress: business.address, addressCountry: "KR" },
    // 요일별 입력이 있을 때만 넣는다. 자유 글은 형식이 정해져 있지 않아 넣지 않는다.
    ...(business.openingHours
      ? {
          openingHours: openingHoursStrings(business.openingHours),
          openingHoursSpecification: openingHoursSpecification(business.openingHours),
        }
      : {}),
  };
}

export interface Crumb {
  name: string;
  path: string;
}

export function buildJsonLd(options: {
  business: SiteBusiness;
  path: string;
  title: string;
  description: string;
  place?: string;
  crumbs?: Crumb[];
  faqs?: DrainFaq[];
  updatedAt?: string;
}): Node {
  const { business, path, title, description, place, crumbs = [], faqs = [], updatedAt } = options;
  const url = absoluteUrl(path);
  const graph: Node[] = [
    buildPlumberNode(business),
    {
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: title,
      description,
      inLanguage: "ko",
      about: { "@id": businessId() },
      ...(updatedAt ? { dateModified: updatedAt } : {}),
    },
  ];

  for (const service of business.services) {
    if (!service.name.trim()) continue;
    graph.push({
      "@type": "Service",
      name: service.name,
      ...(service.description.trim() ? { description: service.description } : {}),
      provider: { "@id": businessId() },
      ...(place ? { areaServed: { "@type": "AdministrativeArea", name: place } } : {}),
    });
  }

  if (crumbs.length > 1) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((crumb, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: crumb.name,
        item: absoluteUrl(crumb.path),
      })),
    });
  }

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
