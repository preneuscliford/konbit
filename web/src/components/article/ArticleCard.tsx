import Image from "next/image";
import Link from "next/link";
import { articleHref, readMinutes, type ArticleMeta } from "@/lib/article";
import { mediaUrl } from "@/lib/storage";

// Carte d'un article dans le fil : couverture, titre, résumé (le texte du
// post), temps de lecture et « Li plis ».
export default function ArticleCard({
  id,
  article,
  summary,
}: {
  id: number;
  article: ArticleMeta;
  summary: string;
}) {
  const href = articleHref(id, article.slug);
  return (
    <Link
      href={href}
      className="mt-2 block overflow-hidden rounded-2xl border border-stone-200 hover:bg-stone-50"
    >
      {article.cover && (
        <Image
          src={mediaUrl(article.cover.path)}
          alt=""
          width={article.cover.width}
          height={article.cover.height}
          sizes="(max-width: 640px) 90vw, 520px"
          className="aspect-[16/9] w-full object-cover"
        />
      )}
      <span className="block px-3.5 py-3">
        <span className="text-[11px] font-bold uppercase tracking-wide text-brand">
          Atik · {readMinutes(article.word_count)} min lekti
        </span>
        <span className="mt-0.5 block text-[17px] font-extrabold leading-snug text-stone-900">
          {article.title}
        </span>
        <span className="mt-1 line-clamp-3 block whitespace-pre-line text-[14px] leading-normal text-stone-600">
          {summary}
        </span>
        <span className="mt-2 inline-block text-sm font-bold text-brand">
          Li plis →
        </span>
      </span>
    </Link>
  );
}
