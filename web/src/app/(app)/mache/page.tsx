import type { Metadata } from "next";
import { Suspense } from "react";
import MacheView from "@/components/mache/MacheView";
import PageHeader from "@/components/shell/PageHeader";
import { KonbitSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = {
  title: "Mache – Sèvis ak pwodui an Ayiti",
  description:
    "Jwenn moun ki bay sèvis toupre w an Ayiti : plonbye, elektrisyen, kwafè, koutiryè, pwofesè, grafis, trètè… Pri, disponiblite ak kontak WhatsApp dirèk. Gratis sou Konbit 509.",
  alternates: { canonical: "/mache" },
};

// Accueil du mache. ?q= : recherche (résultats non indexés, voir generateMetadata).
export default function MachePage({ searchParams }: PageProps<"/mache">) {
  return (
    <>
      <PageHeader title="Mache" subtitle="Sèvis ak pwodui kominote a" />
      <Suspense fallback={<KonbitSkeleton />}>
        <Search searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Search({
  searchParams,
}: {
  searchParams: PageProps<"/mache">["searchParams"];
}) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 60) : "";
  return <MacheView q={query} />;
}
