import type { Metadata } from "next";
import { Suspense } from "react";
import { MacheFaq, MacheLinks } from "@/components/mache/MacheSeo";
import MacheView from "@/components/mache/MacheView";
import PageHeader from "@/components/shell/PageHeader";
import { KonbitSkeleton } from "@/components/Skeleton";
import { getCommuneNames } from "@/lib/data";

const TITLE = "Marketplace Haïti : achat, vente et services – Konbit 509";
const DESCRIPTION =
  "La marketplace d'Haïti : trouvez plombier, électricien, coiffeuse, couturière, prof, graphiste, traiteur… près de chez vous, avec prix et contact WhatsApp direct. Gratuit. Mache an liy ayisyen : sèvis ak pwodui nan tout komin.";

// Recherche (?q=) : la page reste la même pour Google (canonique /mache) et
// les résultats ne sont pas indexés.
export async function generateMetadata({
  searchParams,
}: PageProps<"/mache">): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    title: { absolute: TITLE },
    description: DESCRIPTION,
    keywords: [
      "marketplace Haïti",
      "Haiti marketplace",
      "marketplace haitienne",
      "achat vente Haïti",
      "acheter vendre Haïti",
      "petites annonces Haïti",
      "services Haïti",
      "trouver un plombier Haïti",
      "freelance Haïti",
      "mache an liy Ayiti",
      "sèvis Ayiti",
      "Konbit 509",
    ],
    alternates: { canonical: "/mache" },
    openGraph: {
      type: "website",
      url: "/mache",
      title: TITLE,
      description: DESCRIPTION,
    },
    robots: q ? { index: false, follow: true } : undefined,
  };
}

export default function MachePage({ searchParams }: PageProps<"/mache">) {
  return (
    <>
      <PageHeader title="Mache" subtitle="Sèvis ak pwodui kominote a" heading={false} />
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
  const names = await getCommuneNames();
  return (
    <MacheView
      q={query}
      h1="Marketplace Haïti : sèvis ak pwodui toupre w"
      intro="Jwenn moun ki bay sèvis ak pwodui nan komin ou, ak pri yo ak kontak WhatsApp dirèk. La marketplace haïtienne gratuite : achat, vente et services partout en Haïti."
      after={
        query ? null : (
          <>
            <MacheLinks names={names} />
            <MacheFaq />
          </>
        )
      }
    />
  );
}
