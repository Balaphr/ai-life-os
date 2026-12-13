import type { MetadataRoute } from "next";
import { getDbTools } from "@/lib/tools/service";
import { CATEGORY_DEFINITIONS } from "@/lib/tools/registry";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = ["", "/tools", "/pricing", "/about", "/contact", "/faq", "/privacy", "/terms", "/cookies", "/login", "/register"];
  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "daily" : "weekly",
    priority: path === "" ? 1 : 0.7,
  }));

  for (const category of CATEGORY_DEFINITIONS) {
    entries.push({ url: `${baseUrl}/tools/${category.slug}`, changeFrequency: "weekly", priority: 0.8 });
  }

  try {
    for (const tool of getDbTools().filter((t) => t.enabled)) {
      entries.push({ url: `${baseUrl}/tools/${tool.slug}`, changeFrequency: "monthly", priority: 0.9 });
    }
  } catch {
    /* sitemap is best-effort */
  }

  return entries;
}
