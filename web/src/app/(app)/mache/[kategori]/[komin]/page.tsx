import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { MacheLinks } from "@/components/mache/MacheSeo";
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
  return { category: all ? "" : kategori, commune: komin, place: names[komin], names };
}

// « Plombier, électricien, mécanicien à Delmas » : la recherche locale
// (métier + ville) est celle qui amène des clients.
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
  const offers = count > 0 ? `${count} offre${count > 1 ? "s" : ""}` : "Offres";
  // Titre complet (sans le suffixe du gabarit) : moins de ~60 caractères.
  const title = c
    ? `${c.fr} à ${place} | Konbit 509`
    : `Marketplace ${place}, Haïti : services et produits`;
  const description = c
    ? `${c.fr} à ${place}, Haïti : ${offers.toLowerCase()} avec prix et contact WhatsApp direct. ${c.seo} nan ${place}, sou Konbit 509.`
    : `${offers} à ${place}, Haïti : plombier, coiffeuse, couturière, prof, traiteur… avec prix et contact WhatsApp direct. Sèvis ak pwodui nan ${place}, sou Konbit 509.`;
  const path = `/mache/${category || ALL_CATEGORIES}/${commune}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", url: path, title, description },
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
  const { category, commune, place, names } = found;
  const c = category ? offerCategory(category) : null;
  return (
    <>
      <PageHeader title={c ? c.label : "Mache"} subtitle={place} back heading={false} />
      <MacheView
        category={category}
        commune={commune}
        h1={c ? `${c.label} nan ${place}` : `Sèvis ak pwodui nan ${place}`}
        intro={
          c
            ? `${c.fr} à ${place}, Haïti : prix, disponibilités et contact WhatsApp direct.`
            : `Marketplace ${place} : tous les services et produits proposés à ${place}, Haïti.`
        }
        after={<MacheLinks category={category} names={names} />}
      />
    </>
  );
}
