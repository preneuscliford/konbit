// Mache (marketplace) : catégories des offres, unités de prix, zones et petits
// outils partagés (serveur et navigateur).
// Schéma : supabase/migrations/20261209120000_mache.sql

import { formatPrice, type BusinessItem } from "./business";

// Le slug sert aussi d'adresse : /mache/<slug> et /mache/<slug>/<komin>.
// « seo » : le nom des métiers tel que les gens le cherchent sur Google.
export const OFFER_CATEGORIES = [
  {
    value: "reparasyon",
    label: "Reparasyon & antretyen",
    seo: "Plonbye, elektrisyen, mekanisyen, frijidè",
    fr: "Plombier, électricien, mécanicien",
  },
  {
    value: "konstriksyon",
    label: "Konstriksyon & renovasyon",
    seo: "Mason, bòs chapant, pent, karo, fè",
    fr: "Maçon, menuisier, peintre",
  },
  {
    value: "menaj",
    label: "Menaj & travay lakay",
    seo: "Netwayaj, lesiv, jadinye, gadò timoun",
    fr: "Ménage, nettoyage, jardinier",
  },
  {
    value: "bote",
    label: "Bote & swen",
    seo: "Kwafè, tres, barbye, manikir, makiyaj",
    fr: "Coiffure, tresses, manucure",
  },
  {
    value: "mod",
    label: "Mòd, koutiryè & atizana",
    seo: "Koutiryè, rad sou mezi, bijou, atizana",
    fr: "Couturière, vêtements sur mesure",
  },
  {
    value: "manje",
    label: "Manje & bwason",
    seo: "Trètè, gato, patisri, manje lakay",
    fr: "Traiteur, gâteaux, pâtisserie",
  },
  {
    value: "evenman",
    label: "Evènman",
    seo: "DJ, fotograf, videyo, dekorasyon, sono",
    fr: "DJ, photographe, décoration",
  },
  {
    value: "fomasyon",
    label: "Kou & fòmasyon",
    seo: "Leson patikilye, lang, enfòmatik, mizik",
    fr: "Cours particuliers, formation",
  },
  {
    value: "teknoloji",
    label: "Teknoloji",
    seo: "Reparasyon telefòn ak òdinatè, entènèt, kamera",
    fr: "Réparation téléphone, ordinateur",
  },
  {
    value: "dijital",
    label: "Grafik, web & maketing",
    seo: "Logo, sit entènèt, rezo sosyal, monte videyo",
    fr: "Graphiste, logo, site web",
  },
  {
    value: "ekriti",
    label: "Ekriti & tradiksyon",
    seo: "Tradiksyon, redaksyon, CV, dokiman",
    fr: "Traduction, rédaction, CV",
  },
  {
    value: "transpo",
    label: "Transpò & livrezon",
    seo: "Moto, machin, demenajman, livrezon",
    fr: "Transport, livraison, déménagement",
  },
  {
    value: "sante",
    label: "Sante & byennèt",
    seo: "Enfimyè, masaj, fizyoterapi, antrenè",
    fr: "Infirmière, massage, coach",
  },
  {
    value: "biznis",
    label: "Konsèy & sèvis pwofesyonèl",
    seo: "Kontab, avoka, asirans, papye",
    fr: "Comptable, avocat, assurance",
  },
  {
    value: "komes",
    label: "Pwodui & komès",
    seo: "Rad, soulye, elektwonik, pyès, pwodui lokal",
    fr: "Achat et vente de produits",
  },
  {
    value: "agrikilti",
    label: "Agrikilti & bèt",
    seo: "Semans, angrè, bèt, veterinè",
    fr: "Semences, animaux, vétérinaire",
  },
  {
    value: "lot",
    label: "Lòt",
    seo: "Lòt sèvis ak pwodui",
    fr: "Autres services",
  },
] as const;

// Grandes villes mises en avant dans les liens du mache (pages
// /mache/<kategori>/<komin> que Google découvre ainsi).
export const TOP_COMMUNES = [
  "port-au-prince",
  "delmas",
  "petion-ville",
  "carrefour",
  "tabarre",
  "croix-des-bouquets",
  "cap-haitien",
  "les-cayes",
  "jacmel",
  "gonaives",
  "saint-marc",
] as const;

export type OfferCategory = (typeof OFFER_CATEGORIES)[number]["value"];

export const isOfferCategory = (v: unknown): v is OfferCategory =>
  typeof v === "string" && OFFER_CATEGORIES.some((c) => c.value === v);

export const offerCategory = (v: string) =>
  OFFER_CATEGORIES.find((c) => c.value === v) ?? OFFER_CATEGORIES.at(-1)!;

// Catégorie d'offre proposée d'après celle de la fiche (même table que la
// migration 20261209120000_mache.sql).
const FROM_BUSINESS: Record<string, OfferCategory> = {
  food: "manje",
  retail: "komes",
  beauty: "bote",
  health: "sante",
  education: "fomasyon",
  construction: "konstriksyon",
  transport: "transpo",
  tech: "teknoloji",
  crafts: "mod",
  agriculture: "agrikilti",
  services: "biznis",
};

export const offerCategoryFor = (businessCategory: string): OfferCategory =>
  FROM_BUSINESS[businessCategory] ?? "lot";

export const PRICE_UNITS = [
  { value: "fixed", label: "Pri fiks" },
  { value: "from", label: "Apati" },
  { value: "hour", label: "Pa èdtan" },
  { value: "day", label: "Pa jou" },
  { value: "month", label: "Pa mwa" },
  { value: "unit", label: "Pa pyès" },
] as const;

export type PriceUnit = (typeof PRICE_UNITS)[number]["value"];

export const AREAS = [
  { value: "local", label: "Nan zòn mwen", long: "Kliyan an vin jwenn mwen" },
  { value: "travel", label: "M ap deplase", long: "Mwen vin lakay kliyan an" },
  { value: "remote", label: "A distans", long: "Sou entènèt, nenpòt kote" },
  { value: "delivery", label: "Livrezon", long: "Mwen voye l bay kliyan an" },
] as const;

export type OfferArea = (typeof AREAS)[number]["value"];

export const areaLabel = (v: string) =>
  AREAS.find((a) => a.value === v)?.label ?? "";

// Adresse d'une liste du mache. Commune sans catégorie : /mache/tout/<komin>.
export const ALL_CATEGORIES = "tout";

export function macheHref(category: string, commune: string): string {
  if (!category && !commune) return "/mache";
  if (!commune) return `/mache/${category}`;
  return `/mache/${category || ALL_CATEGORIES}/${commune}`;
}

export const OFFER_LIMITS = { name: 80, description: 1500, availability: 120 };

// « 1 500 goud / èdtan », « Apati 2 000 goud », « Pri sou demann ».
export function formatOfferPrice(
  item: Pick<BusinessItem, "price" | "currency" | "price_unit">,
): string {
  const base = formatPrice(item.price, item.currency);
  if (item.price === null || item.price === 0) return base;
  switch (item.price_unit) {
    case "from":
      return `Apati ${base}`;
    case "hour":
      return `${base} / èdtan`;
    case "day":
      return `${base} / jou`;
    case "month":
      return `${base} / mwa`;
    case "unit":
      return `${base} / pyès`;
    default:
      return base;
  }
}

export function formatDelay(days: number | null): string | null {
  if (days === null) return null;
  if (days === 0) return "Menm jou a";
  return days === 1 ? "1 jou" : `${days} jou`;
}

// Recherche : même normalisation que la colonne search_text de la base.
export function searchTerms(q: string): string[] {
  return q
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 5);
}

// Offre avec son vendeur, telle que la renvoient les listes du mache.
export interface Offer extends BusinessItem {
  created_at: string;
  seller: {
    slug: string;
    name: string;
    logo_path: string | null;
    verified: boolean;
    commune_slug: string;
    seller_kind: "person" | "business";
  };
}

export const SELLER_FIELDS =
  "slug, name, logo_path, verified, commune_slug, seller_kind, status";
