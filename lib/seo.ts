import type { Metadata } from "next";

export function pageMetadata(
  title: string,
  description: string,
  path: string,
  extra: Partial<Metadata> = {}
): Metadata {
  const url = `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}${path}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url, type: "website" },
    twitter: { card: "summary_large_image", title, description },
    ...extra,
  };
}

export interface BreadcrumbItem {
  name: string;
  href: string;
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}${item.href}`,
    })),
  };
}

export function softwareSourceJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "UtilityHub",
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
