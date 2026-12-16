import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";

// Lecture seule du contenu public de Konbit 509 (même base que l'app mobile).
// Clé publique : les règles RLS ne laissent passer que ce qui est visible
// par tout le monde dans l'app (konbits visibles, profils publics).
import {
  BUSINESS_FIELDS,
  ITEM_FIELDS,
  type Business,
  type BusinessItem,
  type FeedBusiness,
} from "./business";
import { SELLER_FIELDS, searchTerms, type Offer } from "./mache";
import { SUPABASE_URL } from "./storage";
import {
  ARTICLE_FIELDS,
  attachArticles,
  type Article,
  type ArticleMeta,
} from "./article";

export { mediaUrl, profileImageUrl } from "./storage";
const supabase = createClient(
  SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  },
);

// konbit : action collective (titre, lieu, durée, participants) ;
// discussion : simple message ; idea / project : anciens types (app v1).
export type KonbitKind = "konbit" | "discussion" | "idea" | "project";

export interface KonbitImage {
  type: "image";
  path: string;
  width: number;
  height: number;
}

export interface Konbit {
  id: number;
  body: string;
  commune_slug: string;
  created_at: string;
  kind: KonbitKind;
  media: KonbitImage[];
  participant_count: number;
  reply_count: number;
  like_count: number;
  author_id: string;
  author_pseudo: string | null;
  author_name: string | null;
  author_avatar: string | null;
  // Rempli seulement quand la lecture se fait avec la session de l'utilisateur.
  joined?: boolean;
  liked?: boolean;
  // Konbit (action collective) seulement ; vides pour un message.
  title: string | null;
  address_detail: string | null;
  starts_at: string | null;
  ends_at: string | null;
  max_participants: number | null;
  // Repost : publication d'origine (vide si supprimée), nombre de reposts et
  // repost simple de l'utilisateur (rempli avec sa session).
  repost_of?: number | null;
  is_repost?: boolean;
  repost_count?: number;
  reposted?: boolean;
  original?: KonbitOriginal | null;
  // Repost ou « Site » d'une fiche business.
  business_id?: number | null;
  business?: FeedBusiness | null;
  // Atik attaché au post (texte long lisible sur /atik/…), s'il y en a un.
  article?: ArticleMeta | null;
}

// Publication d'origine d'un repost, telle que la renvoie le fil.
export type KonbitOriginal = Pick<
  Konbit,
  | "id"
  | "body"
  | "kind"
  | "title"
  | "commune_slug"
  | "address_detail"
  | "starts_at"
  | "ends_at"
  | "max_participants"
  | "media"
  | "created_at"
  | "participant_count"
  | "reply_count"
  | "like_count"
  | "author_id"
  | "author_pseudo"
  | "author_name"
  | "author_avatar"
> & { repost_count?: number; article?: ArticleMeta | null };

export interface Profile {
  id: string;
  pseudo: string;
  display_name: string | null;
  bio: string | null;
  avatar_path: string | null;
  cover_path: string | null;
  commune_slug: string | null;
  followers_count: number;
  following_count: number;
  created_at: string;
}

// Message à l’intérieur d’un konbit (parent_id vide) ou réponse à un message.
export interface Reply {
  id: number;
  body: string;
  created_at: string;
  parent_id: number | null;
  like_count: number;
  author_id: string;
  author: {
    pseudo: string | null;
    display_name: string | null;
    avatar_path: string | null;
  } | null;
}

const PROFILE_FIELDS =
  "id, pseudo, display_name, bio, avatar_path, cover_path, commune_slug, followers_count, following_count, created_at";

export async function getRecentKonbits(limit = 20): Promise<Konbit[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("feed");
  const { data, error } = await supabase.rpc("konbit_feed", {
    page_size: limit,
  });
  if (error) throw error;
  return attachArticles(supabase, (data ?? []) as Konbit[]);
}

export const KONBITS_PAGE_SIZE = 20;

// Page « Konbit yo » : du plus récent au plus ancien, page suivante à partir
// du dernier konbit affiché (date + id), comme le fil de l'app.
export async function getKonbitPage(
  cursor: { createdAt: string; id: number } | null,
): Promise<Konbit[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("feed");
  const { data, error } = await supabase.rpc("konbit_feed", {
    cursor_created_at: cursor?.createdAt ?? null,
    cursor_id: cursor?.id ?? null,
    page_size: KONBITS_PAGE_SIZE,
  });
  if (error) throw error;
  return attachArticles(supabase, (data ?? []) as Konbit[]);
}

export async function getKonbit(id: number): Promise<Konbit | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`konbit:${id}`);
  const { data, error } = await supabase.rpc("konbit_feed", {
    only_id: id,
    page_size: 1,
  });
  if (error) throw error;
  const [k] = await attachArticles(supabase, (data ?? []) as Konbit[]);
  return k ?? null;
}

// Article complet (page /atik). Même étiquette de cache que son post : une
// modification vide les deux.
export async function getArticle(id: number): Promise<Article | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`konbit:${id}`);
  const { data, error } = await supabase
    .from("konbit_articles")
    .select(ARTICLE_FIELDS)
    .eq("konbit_id", id)
    .maybeSingle();
  if (error) return null;
  return data as Article | null;
}

export async function getReplies(konbitId: number): Promise<Reply[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`konbit:${konbitId}`);
  const { data, error } = await supabase
    .from("konbit_replies")
    .select(
      "id, body, created_at, parent_id, like_count, author_id, author:profiles!konbit_replies_author_id_fkey(pseudo, display_name, avatar_path)",
    )
    .eq("konbit_id", konbitId)
    .eq("status", "visible")
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(300);
  if (error) throw error;
  return (data ?? []) as unknown as Reply[];
}

export async function getProfile(pseudo: string): Promise<Profile | null> {
  "use cache";
  cacheLife("minutes");
  // Vidée par app/actions/profile.ts (modification, abonnement).
  cacheTag(`profile:${pseudo.toLowerCase()}`);
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
    .ilike("pseudo", pseudo)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function getKonbitsByAuthor(authorId: string): Promise<Konbit[]> {
  "use cache";
  cacheLife("minutes");
  const { data, error } = await supabase.rpc("konbit_feed", {
    only_author: authorId,
    page_size: KONBITS_PAGE_SIZE,
  });
  if (error) throw error;
  return attachArticles(supabase, (data ?? []) as Konbit[]);
}

export async function getRecentPseudos(limit = 50): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  const { data, error } = await supabase
    .from("profiles")
    .select("pseudo")
    .not("pseudo", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((p) => p.pseudo as string);
}

// Communes : même source que l'app (API HaitiScope), changent rarement.
export async function getCommuneNames(): Promise<Record<string, string>> {
  "use cache";
  // L'API HaitiScope peut être indisponible (panne, certificat expiré) : la
  // page ne doit pas planter pour autant. En cas d'échec, liste vide (les
  // pages affichent alors le code de la commune) gardée quelques minutes
  // seulement, pour se rétablir dès que l'API revient.
  try {
    const res = await fetch("https://api.haitiscope.com/api/v1/konbit/communes", {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const list = (await res.json()) as { slug: string; name: string }[];
    cacheLife("days");
    return Object.fromEntries(list.map((c) => [c.slug, c.name]));
  } catch (error) {
    console.error("getCommuneNames:", error);
    cacheLife("minutes");
    return {};
  }
}

// ─── Fiches business ───────────────────────────────────────────────────────
// Étiquettes de cache : « businesses » (annuaire) et « business:<slug> »
// (une fiche) ; vidées par app/actions/business.ts après une modification.

export async function getBusiness(slug: string): Promise<Business | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("businesses", `business:${slug}`);
  const { data, error } = await supabase
    .from("businesses")
    .select(BUSINESS_FIELDS)
    .eq("slug", slug.toLowerCase())
    .eq("status", "visible")
    .maybeSingle();
  if (error) throw error;
  return data as Business | null;
}

export async function getBusinessItems(
  businessId: number,
  slug: string,
): Promise<BusinessItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`business:${slug}`);
  const { data, error } = await supabase
    .from("business_items")
    .select(ITEM_FIELDS)
    .eq("business_id", businessId)
    .eq("status", "visible")
    .order("position", { ascending: true })
    .order("id", { ascending: true })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as BusinessItem[];
}

// Plan du site : les articles visibles des fiches visibles (adresse /b/<slug>/atik/<id>).
export async function getItemSitemap(
  limit = 1000,
): Promise<{ id: number; slug: string; updated_at: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("businesses");
  const { data, error } = await supabase
    .from("business_items")
    .select("id, updated_at, business:businesses!inner(slug, status)")
    .eq("status", "visible")
    .eq("business.status", "visible")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (
    (data ?? []) as unknown as {
      id: number;
      updated_at: string;
      business: { slug: string } | null;
    }[]
  )
    .filter((r) => r.business)
    .map((r) => ({
      id: r.id,
      slug: r.business!.slug,
      updated_at: r.updated_at,
    }));
}

// Page d'un article : l'article visible d'une fiche visible.
export async function getBusinessItem(
  businessId: number,
  slug: string,
  itemId: number,
): Promise<BusinessItem | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`business:${slug}`);
  const { data, error } = await supabase
    .from("business_items")
    .select(ITEM_FIELDS)
    .eq("id", itemId)
    .eq("business_id", businessId)
    .eq("status", "visible")
    .maybeSingle();
  if (error) throw error;
  return data as BusinessItem | null;
}

// Annuaire : les fiches vérifiées puis les plus récentes, filtrées par catégorie et commune.
export async function getBusinesses(
  filter: { category?: string; commune?: string } = {},
): Promise<Business[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("businesses");
  let query = supabase
    .from("businesses")
    .select(BUSINESS_FIELDS)
    .eq("status", "visible");
  if (filter.category) query = query.eq("category", filter.category);
  if (filter.commune) query = query.eq("commune_slug", filter.commune);
  const { data, error } = await query
    .order("verified", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? []) as Business[];
}

// ─── Mache ─────────────────────────────────────────────────────────────────
// Offres visibles de vendeurs visibles, filtrées par catégorie, commune du
// vendeur et mots cherchés (colonne search_text, sans accents). Les offres
// disponibles d'abord, puis les plus récentes.
export async function getOffers(
  filter: { category?: string; commune?: string; q?: string } = {},
  limit = 48,
): Promise<Offer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("businesses");
  let query = supabase
    .from("business_items")
    .select(`${ITEM_FIELDS}, created_at, seller:businesses!inner(${SELLER_FIELDS})`)
    .eq("status", "visible")
    .eq("seller.status", "visible");
  if (filter.category) query = query.eq("category", filter.category);
  if (filter.commune) query = query.eq("seller.commune_slug", filter.commune);
  for (const term of searchTerms(filter.q ?? ""))
    query = query.ilike("search_text", `%${term}%`);
  const { data, error } = await query
    .order("available", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Offer[];
}

// Nombre d'offres par catégorie et par « catégorie/commune » : pour afficher
// les catégories, le plan du site, et ne pas indexer les pages vides.
export async function getOfferCounts(): Promise<{
  byCategory: Record<string, number>;
  byPlace: Record<string, number>;
}> {
  "use cache";
  cacheLife("hours");
  cacheTag("businesses");
  const { data, error } = await supabase
    .from("business_items")
    .select("category, seller:businesses!inner(commune_slug, status)")
    .eq("status", "visible")
    .eq("seller.status", "visible")
    .limit(5000);
  const byCategory: Record<string, number> = {};
  if (error) {
    console.error("getOfferCounts:", error);
    cacheLife("minutes");
    return { byCategory, byPlace: {} };
  }
  const byPlace: Record<string, number> = {};
  for (const row of (data ?? []) as unknown as {
    category: string;
    seller: { commune_slug: string };
  }[]) {
    byCategory[row.category] = (byCategory[row.category] ?? 0) + 1;
    const key = `${row.category}/${row.seller.commune_slug}`;
    byPlace[key] = (byPlace[key] ?? 0) + 1;
  }
  return { byCategory, byPlace };
}

export async function getBusinessByOwner(
  ownerId: string,
): Promise<Business | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("businesses");
  const { data, error } = await supabase
    .from("businesses")
    .select(BUSINESS_FIELDS)
    .eq("owner_id", ownerId)
    .eq("status", "visible")
    .maybeSingle();
  if (error) throw error;
  return data as Business | null;
}

export async function getBusinessSlugs(
  limit = 500,
): Promise<{ slug: string; updated_at: string; owner_pseudo: string | null }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("businesses");
  const { data, error } = await supabase
    .from("businesses")
    .select("slug, updated_at, owner:profiles!businesses_owner_id_fkey(pseudo)")
    .eq("status", "visible")
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map(({ owner, ...b }) => ({
    ...b,
    owner_pseudo: (Array.isArray(owner) ? owner[0] : owner)?.pseudo ?? null,
  }));
}

export async function getProfileById(
  id: string,
): Promise<Pick<
  Profile,
  "id" | "pseudo" | "display_name" | "avatar_path"
> | null> {
  "use cache";
  cacheLife("hours");
  const { data, error } = await supabase
    .from("profiles")
    .select("id, pseudo, display_name, avatar_path")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type FollowPerson = Pick<
  Profile,
  "id" | "pseudo" | "display_name" | "avatar_path" | "bio"
>;

// Abonnés (« followers ») ou abonnements (« following ») d'un membre.
export async function getFollowList(
  userId: string,
  pseudo: string,
  kind: "followers" | "following",
): Promise<FollowPerson[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`profile:${pseudo.toLowerCase()}`);
  const fields = "id, pseudo, display_name, avatar_path, bio";
  const query =
    kind === "followers"
      ? supabase
          .from("follows")
          .select(
            `created_at, person:profiles!follows_follower_id_fkey(${fields})`,
          )
          .eq("followee_id", userId)
      : supabase
          .from("follows")
          .select(
            `created_at, person:profiles!follows_followee_id_fkey(${fields})`,
          )
          .eq("follower_id", userId);
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return ((data ?? []) as unknown as { person: FollowPerson | null }[])
    .map((row) => row.person)
    .filter((p): p is FollowPerson => !!p?.pseudo);
}
