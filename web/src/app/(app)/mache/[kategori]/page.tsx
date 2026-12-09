import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import MacheView from "@/components/mache/MacheView";
import PageHeader from "@/components/shell/PageHeader";
import { KonbitSkeleton } from "@/components/Skeleton";
import { getOfferCounts } from "@/lib/data";
import { isOfferCategory, OFFER_CATEGORIES, offerCategory } from "@/lib/mache";

export function generateStaticParams() {
  return OFFER_CATEGORIES.map((c) => ({ kategori: c.value }));
}

export async function generateMetadata({
  params,
}: PageProps<"/mache/[kategori]">): Promise<Metadata> {
  const { kategori } = await params;
  if (!isOfferCategory(kategori)) return { robots: { index: false } };
  const c = offerCategory(kategori);
  const { byCategory } = await getOfferCounts();
  const count = byCategory[kategori] ?? 0;
  return {
    title: `${c.label} an Ayiti`,
    description: `${c.seo} : ${count > 0 ? `${count} òf` : "òf"} sou Konbit 509, ak pri, disponiblite ak kontak WhatsApp dirèk. Chwazi komin ou.`,
    alternates: { canonical: `/mache/${kategori}` },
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
  return (
    <>
      <PageHeader title={c.label} subtitle={c.seo} back />
      <MacheView category={kategori} />
    </>
  );
}
