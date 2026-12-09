import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { MacheLinks } from "@/components/mache/MacheSeo";
import MacheView from "@/components/mache/MacheView";
import PageHeader from "@/components/shell/PageHeader";
import { KonbitSkeleton } from "@/components/Skeleton";
import { getCommuneNames, getOfferCounts } from "@/lib/data";
import { isOfferCategory, OFFER_CATEGORIES, offerCategory } from "@/lib/mache";

export function generateStaticParams() {
  return OFFER_CATEGORIES.map((c) => ({ kategori: c.value }));
}

// Titre en français d'abord (« Plombier, électricien, mécanicien en Haïti »),
// la façon dont la plupart des gens cherchent, puis la catégorie en kreyòl.
export async function generateMetadata({
  params,
}: PageProps<"/mache/[kategori]">): Promise<Metadata> {
  const { kategori } = await params;
  if (!isOfferCategory(kategori)) return { robots: { index: false } };
  const c = offerCategory(kategori);
  const { byCategory } = await getOfferCounts();
  const count = byCategory[kategori] ?? 0;
  // Titre complet (sans le suffixe du gabarit) : moins de ~60 caractères.
  const title = `${c.fr} en Haïti | Konbit 509`;
  const description = `${c.fr} en Haïti : ${count > 0 ? `${count} offre${count > 1 ? "s" : ""}` : "offres"} avec prix, disponibilités et contact WhatsApp direct, sur la marketplace Konbit 509. ${c.seo} an Ayiti.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/mache/${kategori}` },
    openGraph: { type: "website", url: `/mache/${kategori}`, title, description },
    // Une page vide ne doit pas être indexée (contenu pauvre).
    robots: count > 0 ? undefined : { index: false, follow: true },
  };
}

export default function CategoryPage({ params }: PageProps<"/mache/[kategori]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Mache" />
          <KonbitSkeleton />
        </>
      }
    >
      <Category params={params} />
    </Suspense>
  );
}

async function Category({ params }: { params: PageProps<"/mache/[kategori]">["params"] }) {
  const { kategori } = await params;
  if (!isOfferCategory(kategori)) notFound();
  const c = offerCategory(kategori);
  const names = await getCommuneNames();
  return (
    <>
      <PageHeader title={c.label} subtitle="Mache" back heading={false} />
      <MacheView
        category={kategori}
        h1={`${c.label} an Ayiti`}
        intro={`${c.seo}. ${c.fr} en Haïti : comparez les prix et contactez directement sur WhatsApp.`}
        after={<MacheLinks category={kategori} names={names} />}
      />
    </>
  );
}
