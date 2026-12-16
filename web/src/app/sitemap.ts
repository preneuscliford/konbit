import type { MetadataRoute } from "next";
import {
  getBusinessSlugs,
  getItemSitemap,
  getOfferCounts,
  getRecentKonbits,
} from "@/lib/data";
import { articleHref } from "@/lib/article";
import { isRichKonbit } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { CITIES } from "@/lib/weather";

// Plan du site pour Google : accueil, konbits récents, fiches business et
// leurs articles, profils. Les pages de compte (connexion, notifications,
// modification, administration) n'y sont pas : elles ne sont pas indexées.
// Seuls les posts riches (konbit, article, texte d'au moins quelques phrases)
// et les profils qui ont un post riche ou une fiche business y figurent, comme
// pour le noindex des pages /k et /u : trop de pages maigres font baisser tout
// le site aux yeux de Google.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [konbits, businesses, items, counts] = await Promise.all([
    getRecentKonbits(200),
    getBusinessSlugs(500),
    getItemSitemap(1000),
    getOfferCounts(),
  ]);
  const rich = konbits.filter((k) => !k.is_repost && isRichKonbit(k));
  const pseudos = [
    ...new Set(
      [...rich.map((k) => k.author_pseudo), ...businesses.map((b) => b.owner_pseudo)]
        .filter((p): p is string => !!p),
    ),
  ];
  return [
    { url: SITE_URL, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE_URL}/konbit`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/mache`, changeFrequency: "daily", priority: 0.9 },
    // Pages du mache qui ont des offres (les vides ne sont pas indexées).
    ...Object.keys(counts.byCategory).map((c) => ({
      url: `${SITE_URL}/mache/${c}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...Object.keys(counts.byPlace).map((key) => ({
      url: `${SITE_URL}/mache/${key}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/meteo`, changeFrequency: "hourly", priority: 0.9 },
    ...CITIES.map((c) => ({
      url: `${SITE_URL}/meteo/${c.slug}`,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/to-dola`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/enflasyon`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/transfe`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/pouvwa-acha`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/egzamen`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/done`, changeFrequency: "daily", priority: 0.8 },
    ...["/kat", "/kat/fr", "/kat/en"].map((p) => ({
      url: `${SITE_URL}${p}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...["kondisyon", "konfidansyalite", "sekirite-timoun"].map((p) => ({
      url: `${SITE_URL}/${p}`,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
    ...businesses.map((b) => ({
      url: `${SITE_URL}/b/${b.slug}`,
      lastModified: b.updated_at,
      priority: 0.8,
    })),
    ...items.map((i) => ({
      url: `${SITE_URL}/b/${i.slug}/atik/${i.id}`,
      lastModified: i.updated_at,
      priority: 0.7,
    })),
    // Post avec article : la page de lecture (/atik/…), mieux placée.
    ...rich.map((k) =>
      k.article
        ? {
            url: `${SITE_URL}${articleHref(k.id, k.article.slug)}`,
            lastModified: k.article.updated_at,
            priority: 0.8,
          }
        : {
            url: `${SITE_URL}/k/${k.id}`,
            lastModified: k.created_at,
            priority: 0.7,
          },
    ),
    ...pseudos.map((p) => ({ url: `${SITE_URL}/u/${p}`, priority: 0.6 })),
  ];
}
