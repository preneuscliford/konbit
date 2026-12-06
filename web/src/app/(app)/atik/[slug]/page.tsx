import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import ArticleBlocks from "@/components/article/ArticleBlocks";
import AppPromo from "@/components/AppPromo";
import Avatar from "@/components/Avatar";
import KonbitDetail from "@/components/feed/KonbitDetail";
import JsonLd from "@/components/seo/JsonLd";
import PageHeader from "@/components/shell/PageHeader";
import { KonbitSkeleton } from "@/components/Skeleton";
import {
  articleHref,
  formatUpdated,
  parseArticleParam,
  readMinutes,
  wasEdited,
  type Article,
} from "@/lib/article";
import {
  getArticle,
  getCommuneNames,
  getKonbit,
  getRecentKonbits,
  getReplies,
  mediaUrl,
  type Konbit,
} from "@/lib/data";
import { articleJsonLd, placeLabel } from "@/lib/seo";
import { displayName, excerpt } from "@/lib/site";

// Page de lecture d'un article : /atik/<slug>-<id>. Seul l'id compte ; une
// adresse avec un autre slug renvoie vers la bonne (liens anciens ou tronqués).
export async function generateStaticParams() {
  const recent = await getRecentKonbits(50);
  const withArticle = recent.filter((k) => k.article && !k.is_repost);
  return withArticle.length
    ? withArticle.map((k) => ({ slug: `${k.article!.slug}-${k.id}` }))
    : [{ slug: "atik-0" }];
}

async function load(
  param: string,
): Promise<{ k: Konbit; a: Article } | "post" | null> {
  const id = parseArticleParam(param);
  if (!id) return null;
  const [k, a] = await Promise.all([getKonbit(id), getArticle(id)]);
  if (!k) return null;
  // Post sans article : sa page habituelle.
  if (!a) return "post";
  return { k, a };
}

export async function generateMetadata({
  params,
}: PageProps<"/atik/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = await load(slug);
  if (found === "post") permanentRedirect(`/k/${parseArticleParam(slug)}`);
  if (!found) return { title: "Atik pa jwenn", robots: { index: false } };
  const { k, a } = found;
  const href = articleHref(k.id, a.slug);
  if (slug !== href.slice("/atik/".length)) permanentRedirect(href);
  const author = displayName(k.author_name, k.author_pseudo);
  const communes = await getCommuneNames();
  const place = placeLabel(k.commune_slug, communes[k.commune_slug] ?? k.commune_slug);
  const description = excerpt(k.body);
  return {
    title: `${a.title} – ${author}`,
    description,
    authors: [{ name: author }],
    alternates: { canonical: href },
    openGraph: {
      type: "article",
      title: a.title,
      description,
      publishedTime: a.created_at,
      modifiedTime: a.updated_at,
      authors: [author],
      tags: ["konbit", place],
      images: a.cover
        ? [{ url: mediaUrl(a.cover.path), width: a.cover.width, height: a.cover.height }]
        : ["/opengraph-image"],
    },
  };
}

export default function ArticlePage({ params }: PageProps<"/atik/[slug]">) {
  return (
    <>
      <PageHeader title="Atik" back />
      <Suspense fallback={<KonbitSkeleton />}>
        <ArticleView params={params} />
      </Suspense>
    </>
  );
}

async function ArticleView({
  params,
}: {
  params: PageProps<"/atik/[slug]">["params"];
}) {
  const { slug } = await params;
  const found = await load(slug);
  if (found === "post") permanentRedirect(`/k/${parseArticleParam(slug)}`);
  if (!found) notFound();
  const { k, a } = found;
  const href = articleHref(k.id, a.slug);
  if (slug !== href.slice("/atik/".length)) permanentRedirect(href);

  const [replies, communes] = await Promise.all([
    getReplies(k.id),
    getCommuneNames(),
  ]);
  const communeName = communes[k.commune_slug] ?? k.commune_slug;
  const author = displayName(k.author_name, k.author_pseudo);
  const authorHref = k.author_pseudo ? `/u/${k.author_pseudo}` : null;

  return (
    <>
      <JsonLd data={articleJsonLd(k, a, communeName)} />
      <article className="border-b border-stone-200 pb-8">
        {a.cover && (
          <Image
            src={mediaUrl(a.cover.path)}
            alt=""
            width={a.cover.width}
            height={a.cover.height}
            sizes="(max-width: 640px) 100vw, 600px"
            priority
            className="aspect-[16/9] w-full object-cover"
          />
        )}
        <div className="px-4 pt-6">
          <h1 className="text-[28px] font-extrabold leading-tight text-stone-900 sm:text-[34px]">
            {a.title}
          </h1>
          <div className="mt-4 flex items-center gap-3">
            <Avatar
              name={author}
              avatarPath={k.author_avatar}
              seed={k.author_id}
              size={40}
            />
            <div className="min-w-0 text-sm leading-5">
              {authorHref ? (
                <Link href={authorHref} className="font-bold text-stone-900 hover:underline">
                  {author}
                </Link>
              ) : (
                <span className="font-bold text-stone-900">{author}</span>
              )}
              <p className="text-stone-500">
                <time dateTime={a.created_at}>{formatUpdated(a.created_at)}</time>
                {" · "}
                {readMinutes(a.word_count)} min lekti
                {k.commune_slug !== "national" && ` · ${communeName}`}
              </p>
              {wasEdited(a) && (
                <p className="text-stone-500">
                  Modifye <time dateTime={a.updated_at}>{formatUpdated(a.updated_at)}</time>
                </p>
              )}
            </div>
          </div>
          <div className="mt-7">
            <ArticleBlocks blocks={a.blocks} />
          </div>
        </div>
      </article>
      {/* J'aime, partage, signalement et réponses : ceux du post. */}
      <KonbitDetail konbit={k} communeName={communeName} replies={replies} />
      <AppPromo
        campaign="article-page"
        text="Li, reponn epi swiv moun k ap ekri sou Konbit 509, sou telefòn ou."
      />
    </>
  );
}
