import type { SupabaseClient } from "@supabase/supabase-js";
import type { Konbit, KonbitImage } from "./data";
import { formatKreyolDate } from "./konbit-time";

// Atik : texte long attaché à un post ordinaire (table konbit_articles).
// Le post garde un résumé de 280 caractères (ce que voit l'app mobile) ;
// l'article complet se lit sur /atik/<slug>-<id>.
// Utilisable côté serveur comme côté navigateur.

export type ArticleImage = Omit<KonbitImage, "type">;

export type ArticleBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | ({ type: "img"; caption?: string } & ArticleImage);

// Ce qu'il faut pour la carte du fil.
export interface ArticleMeta {
  slug: string;
  title: string;
  cover: ArticleImage | null;
  word_count: number;
  updated_at: string;
  created_at: string;
}

export interface Article extends ArticleMeta {
  konbit_id: number;
  blocks: ArticleBlock[];
}

export const ARTICLE_META_FIELDS =
  "konbit_id, slug, title, cover, word_count, created_at, updated_at";
export const ARTICLE_FIELDS = `${ARTICLE_META_FIELDS}, blocks`;

// Limites, les mêmes que dans la base (migration konbit_articles).
export const ARTICLE_LIMITS = {
  title: 120,
  heading: 120,
  paragraph: 5000,
  listItems: 30,
  listItem: 500,
  images: 8,
  caption: 200,
  totalText: 20000,
};

export const articleHref = (id: number, slug: string) => `/atik/${slug}-${id}`;

// « kijan-pou-lanse-yon-fem-poul-123 » → 123 (le slug n'est que décoratif).
export function parseArticleParam(param: string): number | null {
  const m = /(?:^|-)(\d{1,15})$/.exec(param);
  return m ? Number(m[1]) : null;
}

// Titre → partie lisible de l'adresse : sans accents, minuscules, tirets.
export function slugify(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");
  return slug || "atik";
}

// Environ 200 mots par minute, au moins une minute.
export const readMinutes = (words: number) =>
  Math.max(1, Math.round(words / 200));

export const formatUpdated = formatKreyolDate;

// Modifié de façon visible (plus d'une heure après la publication).
export const wasEdited = (a: Pick<ArticleMeta, "created_at" | "updated_at">) =>
  new Date(a.updated_at).getTime() - new Date(a.created_at).getTime() > 3_600_000;

// Ajoute aux posts (et aux originaux des reposts) les infos de leur article,
// en une seule requête. Si la table n'existe pas encore ou si la lecture
// échoue, le fil s'affiche quand même, sans les cartes d'article.
export async function attachArticles(
  client: SupabaseClient,
  list: Konbit[],
): Promise<Konbit[]> {
  const ids = new Set<number>();
  for (const k of list) {
    if (k.kind === "discussion") ids.add(k.id);
    if (k.original?.kind === "discussion") ids.add(k.original.id);
  }
  if (ids.size === 0) return list;
  const { data, error } = await client
    .from("konbit_articles")
    .select(ARTICLE_META_FIELDS)
    .in("konbit_id", [...ids]);
  if (error || !data?.length) return list;
  const byId = new Map(
    (data as (ArticleMeta & { konbit_id: number })[]).map((a) => [
      a.konbit_id,
      {
        slug: a.slug,
        title: a.title,
        cover: a.cover,
        word_count: a.word_count,
        created_at: a.created_at,
        updated_at: a.updated_at,
      },
    ]),
  );
  return list.map((k) => {
    const article = byId.get(k.id) ?? null;
    const original =
      k.original && byId.has(k.original.id)
        ? { ...k.original, article: byId.get(k.original.id) }
        : k.original;
    return article || original !== k.original ? { ...k, article, original } : k;
  });
}

// Texte brut de l'article (description, données structurées).
export function articlePlainText(blocks: ArticleBlock[]): string {
  return blocks
    .map((b) =>
      b.type === "ul" ? b.items.join(" · ") : b.type === "img" ? "" : b.text,
    )
    .filter(Boolean)
    .join("\n\n");
}
