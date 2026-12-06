import type { Konbit, KonbitImage } from "./konbits";
import { supabase } from "./supabase";

// Atik : texte long attaché à un post (table konbit_articles, écrit depuis le
// site). Le post garde un résumé de 280 caractères ; l'article complet se lit
// sur la page du post. Schéma : supabase/migrations/20261206120000_konbit_articles.sql.

export type ArticleImage = Omit<KonbitImage, "type">;

export type ArticleBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | ({ type: "img"; caption?: string } & ArticleImage);

export interface ArticleMeta {
  slug: string;
  title: string;
  cover: ArticleImage | null;
  word_count: number;
  created_at: string;
  updated_at: string;
}

export interface Article extends ArticleMeta {
  konbit_id: number;
  blocks: ArticleBlock[];
}

const META_FIELDS = "konbit_id, slug, title, cover, word_count, created_at, updated_at";

// Environ 200 mots par minute, au moins une minute.
export const readMinutes = (words: number) => Math.max(1, Math.round(words / 200));

// Modifié de façon visible (plus d'une heure après la publication).
export const wasEdited = (a: Pick<ArticleMeta, "created_at" | "updated_at">) =>
  new Date(a.updated_at).getTime() - new Date(a.created_at).getTime() > 3_600_000;

// Ajoute aux posts (et aux originaux des reposts) les infos de leur article,
// en une seule requête. En cas d'échec, le fil s'affiche quand même.
export async function attachArticles(list: Konbit[]): Promise<Konbit[]> {
  const ids = new Set<number>();
  for (const k of list) {
    if (k.kind === "discussion") ids.add(k.id);
    if (k.original?.kind === "discussion") ids.add(k.original.id);
  }
  if (ids.size === 0) return list;
  const { data, error } = await supabase.from("konbit_articles").select(META_FIELDS).in("konbit_id", [...ids]);
  if (error || !data?.length) return list;
  const byId = new Map(
    (data as (ArticleMeta & { konbit_id: number })[]).map(({ konbit_id, ...meta }) => [konbit_id, meta]),
  );
  return list.map((k) => {
    const article = byId.get(k.id) ?? null;
    const original =
      k.original && byId.has(k.original.id) ? { ...k.original, article: byId.get(k.original.id) } : k.original;
    return article || original !== k.original ? { ...k, article, original } : k;
  });
}

export async function fetchArticle(konbitId: number): Promise<Article | null> {
  const { data, error } = await supabase
    .from("konbit_articles")
    .select(`${META_FIELDS}, blocks`)
    .eq("konbit_id", konbitId)
    .maybeSingle();
  if (error) throw error;
  return data as Article | null;
}

// ─── Écrire un article depuis l'app ─────────────────────────────────────────
// Même règles que l'éditeur du site (web/src/components/article/ArticleEditor.tsx)
// et que la base (private.article_blocks_valid).

export const ARTICLE_LIMITS = {
  title: 120,
  heading: 120,
  paragraph: 5000,
  listItems: 30,
  listItem: 500,
  totalText: 20000,
  summary: 280,
};

// Texte libre → blocs :
// - ligne qui commence par « - », « • », « * » ou « 1. » : point de liste ;
// - ligne courte (80 caractères), sans ponctuation finale, en début de
//   paragraphe et suivie d'autre texte : sous-titre ;
// - le reste : paragraphes (une ligne vide les sépare).
const BULLET = /^\s*(?:[-•*–]|\d{1,2}[.)])\s+/;
const looksLikeHeading = (line: string) =>
  line.length <= 80 && !/[.!?:;,…»"')]$/.test(line) && !BULLET.test(line);

export function parseArticleText(text: string): ArticleBlock[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: ArticleBlock[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flushPara = () => {
    if (para.length) out.push({ type: "p", text: para.join("\n") });
    para = [];
  };
  const flushList = () => {
    if (list.length) out.push({ type: "ul", items: list });
    list = [];
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
    } else if (BULLET.test(line)) {
      flushPara();
      list.push(line.replace(BULLET, "").trim());
    } else {
      flushList();
      const more = lines.slice(i + 1).some((l) => l.trim());
      if (!para.length && more && looksLikeHeading(line)) out.push({ type: "h2", text: line });
      else para.push(line);
    }
  });
  flushPara();
  flushList();
  return out.filter((b) => (b.type === "ul" ? b.items.some(Boolean) : b.type === "img" || b.text.trim()));
}

// Résumé automatique pour le fil : le début du premier paragraphe.
export function autoSummary(blocks: ArticleBlock[]): string {
  const first = blocks.find((b) => b.type === "p");
  const text = first && first.type === "p" ? first.text.replace(/\s+/g, " ").trim() : "";
  if (text.length <= ARTICLE_LIMITS.summary) return text;
  const cut = text.slice(0, ARTICLE_LIMITS.summary - 3);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 200))}…`;
}

// Adresse lisible : « vetive-ayisyen » (sans accents, 70 caractères max).
export function slugify(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");
  return slug || "atik";
}

// Premier problème à corriger, sous forme de clé de traduction (App.articleEditor.*).
export function articleProblem(
  title: string,
  blocks: ArticleBlock[],
  summary: string,
): { key: string; values?: Record<string, number> } | null {
  const L = ARTICLE_LIMITS;
  if (title.trim().length < 3) return { key: "needTitle" };
  if (title.trim().length > L.title) return { key: "titleTooLong", values: { max: L.title } };
  if (!blocks.some((b) => b.type !== "img")) return { key: "needText" };
  let total = 0;
  for (const b of blocks) {
    if (b.type === "p") {
      if (b.text.length > L.paragraph) return { key: "paragraphTooLong", values: { max: L.paragraph } };
      total += b.text.length;
    } else if (b.type === "h2") {
      if (b.text.length > L.heading) return { key: "headingTooLong", values: { max: L.heading } };
      total += b.text.length;
    } else if (b.type === "ul") {
      if (b.items.length > L.listItems) return { key: "listTooLong", values: { max: L.listItems } };
      for (const item of b.items) {
        if (item.length > L.listItem) return { key: "listItemTooLong", values: { max: L.listItem } };
        total += item.length;
      }
    }
  }
  if (total > L.totalText) return { key: "tooLong", values: { count: total, max: L.totalText } };
  if (!summary.trim()) return { key: "needSummary" };
  if (summary.length > L.summary) return { key: "summaryTooLong", values: { max: L.summary } };
  return null;
}

export class ArticleError extends Error {
  constructor(readonly code: "invalid" | "rate_limited" | "not_allowed" | "offline" | "failed") {
    super(code);
  }
}

// Le post (résumé) et l'article sont créés ensemble par la base.
export async function publishArticle(input: {
  summary: string;
  communeSlug: string;
  title: string;
  cover: ArticleImage | null;
  blocks: ArticleBlock[];
}): Promise<number> {
  const { data, error } = await supabase.rpc("publish_article", {
    summary: input.summary.trim(),
    commune: input.communeSlug,
    article_slug: slugify(input.title),
    article_title: input.title.trim(),
    article_cover: input.cover,
    article_blocks: input.blocks,
  });
  if (error) {
    const message = error.message ?? "";
    if (error.code === "23514") throw new ArticleError("invalid");
    if (message.includes("rate_limited")) throw new ArticleError("rate_limited");
    if (error.code === "42501") throw new ArticleError("not_allowed");
    if (message.includes("Network request failed")) throw new ArticleError("offline");
    throw new ArticleError("failed");
  }
  return data as number;
}

// Pòs → atik : le texte passe en mémoire, pas dans l'adresse de l'écran
// (l'adresse perd les retours à la ligne, qui font paragraphes et listes).
let handoff: { body: string; commune: string } | null = null;
export function setArticleHandoff(body: string, commune: string) {
  handoff = { body, commune };
}
export function takeArticleHandoff() {
  const value = handoff;
  handoff = null;
  return value;
}
