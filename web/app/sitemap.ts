import type { MetadataRoute } from "next";
import { getCurrentLines } from "@/lib/data";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lines = await getCurrentLines();
  return [
    { url: SITE_URL, changeFrequency: "always", priority: 1 },
    { url: `${SITE_URL}/rede`, changeFrequency: "monthly", priority: 0.8 },
    ...lines.map((line) => ({
      url: `${SITE_URL}/linha/${line.line_id}`,
      changeFrequency: "hourly" as const,
      priority: 0.6,
    })),
  ];
}
