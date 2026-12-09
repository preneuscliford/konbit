import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import MacheView from "@/components/mache/MacheView";
import PageHeader from "@/components/shell/PageHeader";
import { KonbitSkeleton } from "@/components/Skeleton";
import { getCommuneNames, getOfferCounts } from "@/lib/data";
import { ALL_CATEGORIES, isOfferCategory, offerCategory } from "@/lib/mache";

// Pages déjà construites : les couples catégorie/commune qui ont des offres.
export async function generateStaticParams() {
  const { byPlace } = await getOfferCounts();
  const params = Object.keys(byPlace).map((key) => {
    const [kategori, komin] = key.split("/");
    return { kategori, komin };
  });
  return params.length ? params : [{ kategori: ALL_CATEGORIES, komin: "port-au-prince" }];
}

async function resolve(params: PageProps<"/mache/[kategori]/[komin]">["params"]) {
  const { kategori, komin } = await params;
  const names = await getCommuneNames();
  const all = kategori === ALL_CATEGORIES;
  if ((!all && !isOfferCategory(kategori)) || !names[komin]) return null;
  return { category: all ? "" : kategori, commune: komin, place: names[komin] };
}

export async function generateMetadata({
  params,
}: PageProps<"/mache/[kategori]/[komin]">): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return { robots: { index: false } };
  const { category, commune, place } = found;
  const { byPlace } = await getOfferCounts();
  const count = category
    ? (byPlace[`${category}/${commune}`] ?? 0)
    : Object.entries(byPlace)
        .filter(([k]) => k.endsWith(`/${commune}`))
        .reduce((n, [, v]) => n + v, 0);
  const c = category ? offerCategory(category) : null;
  const title = c ? `${c.label} nan ${place}` : `Sèvis ak pwodui nan ${place}`;
  return {
    title,
    description: `${c ? c.seo : "Plonbye, kwafè, koutiryè, pwofesè, trètè…"} nan ${place}, Ayiti : ${count > 0 ? `${count} òf` : "òf"} ak pri ak kontak WhatsApp dirèk sou Konbit 509.`,
    alternates: { canonical: `/mache/${category || ALL_CATEGORIES}/${commune}` },
    robots: count > 0 ? undefined : { index: false, follow: true },
  };
}

export default function PlacePage({ params }: PageProps<"/mache/[kategori]/[komin]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Mache" />
          <KonbitSkeleton />
        </>
      }
    >
      <Place params={params} />
    </Suspense>
  );
}

async function Place({ params }: { params: PageProps<"/mache/[kategori]/[komin]">["params"] }) {
  const found = await resolve(params);
  if (!found) notFound();
  const { category, commune, place } = found;
  const title = category ? offerCategory(category).label : "Mache";
  return (
    <>
      <PageHeader title={title} subtitle={place} back />
      <MacheView category={category} commune={commune} />
    </>
  );
}
