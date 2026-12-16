import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import KonbitDetail from "@/components/feed/KonbitDetail";
import AppPromo from "@/components/AppPromo";
import JsonLd from "@/components/seo/JsonLd";
import PageHeader from "@/components/shell/PageHeader";
import { KonbitSkeleton } from "@/components/Skeleton";
import {
  getCommuneNames,
  getKonbit,
  getRecentKonbits,
  getReplies,
  mediaUrl,
} from "@/lib/data";
import { articleHref } from "@/lib/article";
import { formatKonbitRange } from "@/lib/konbit-time";
import { isRichKonbit, konbitJsonLd, placeLabel } from "@/lib/seo";
import { displayName, excerpt } from "@/lib/site";

// Quelques konbits récents sont générés au build ; les autres à la première
// visite, puis resservis depuis le cache (bon pour Google et les petites connexions).
export async function generateStaticParams() {
  const recent = await getRecentKonbits(20);
  return recent.length
    ? recent.map((k) => ({ id: String(k.id) }))
    : [{ id: "0" }];
}

const parseId = (id: string) => (/^\d+$/.test(id) ? Number(id) : null);

export async function generateMetadata({
  params,
}: PageProps<"/k/[id]">): Promise<Metadata> {
  const id = parseId((await params).id);
  const k = id ? await getKonbit(id) : null;
  if (!k) return { title: "Konbit pa jwenn", robots: { index: false } };
  // Post avec article : une seule adresse, la page de lecture.
  if (k.article) permanentRedirect(articleHref(k.id, k.article.slug));
  const author = displayName(k.author_name, k.author_pseudo);
  const image = k.media.find((m) => m.type === "image");
  const communes = await getCommuneNames();
  const where = communes[k.commune_slug] ?? k.commune_slug;
  const place = placeLabel(k.commune_slug, where);
  // Konbit (action collective) : son nom, son lieu et ses dates, avec
  // « Ayiti » pour les recherches du type « konbit Okap », « konbit Haïti ».
  const isKonbit = k.kind === "konbit" && k.title && k.starts_at && k.ends_at;
  const when = isKonbit ? formatKonbitRange(k.starts_at!, k.ends_at!) : "";
  const description = isKonbit
    ? excerpt(`Konbit nan ${place} · ${when}. ${k.body}`)
    : excerpt(`${place} · ${k.body}`);
  return {
    title: isKonbit
      ? `${k.title} – Konbit nan ${place}`
      : `${excerpt(k.body, 60) || "Piblikasyon"} – ${author}, ${place}`,
    description,
    alternates: { canonical: `/k/${k.id}` },
    // Message court : lisible et partageable, mais hors de Google.
    ...(isRichKonbit(k) ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      type: "article",
      title: isKonbit ? `Konbit : ${k.title}` : `${author} sou Konbit 509`,
      description,
      images: image
        ? [
            {
              url: mediaUrl(image.path),
              width: image.width,
              height: image.height,
            },
          ]
        : ["/opengraph-image"],
    },
  };
}

// Les paramètres d'URL sont lus dans un Suspense : squelette tout de suite,
// contenu dès qu'il arrive (règle des Cache Components).
export default function KonbitPage({ params }: PageProps<"/k/[id]">) {
  return (
    <>
      <PageHeader title="Konbit" back />
      <Suspense fallback={<KonbitSkeleton />}>
        <KonbitView params={params} />
      </Suspense>
    </>
  );
}

async function KonbitView({
  params,
}: {
  params: PageProps<"/k/[id]">["params"];
}) {
  const id = parseId((await params).id);
  const k = id ? await getKonbit(id) : null;
  if (!k) notFound();
  if (k.article) permanentRedirect(articleHref(k.id, k.article.slug));
  const [replies, communes] = await Promise.all([
    getReplies(k.id),
    getCommuneNames(),
  ]);

  const communeName = communes[k.commune_slug] ?? k.commune_slug;
  return (
    <>
      <JsonLd data={konbitJsonLd(k, communeName)} />
      <KonbitDetail konbit={k} communeName={communeName} replies={replies} />
      <AppPromo
        campaign="konbit-page"
        text={
          k.kind === "konbit"
            ? "Rejwenn konbit sa a sou telefòn ou epi resevwa mesaj òganizatè a."
            : "Reponn, swiv kominote a epi resevwa notifikasyon sou telefòn ou."
        }
      />
    </>
  );
}
