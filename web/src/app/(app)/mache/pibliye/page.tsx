import type { Metadata } from "next";
import PublishOffer from "@/components/mache/PublishOffer";
import PageHeader from "@/components/shell/PageHeader";
import { getCommuneNames } from "@/lib/data";

export const metadata: Metadata = {
  title: "Pibliye yon òf",
  robots: { index: false },
};

// Publier une offre : un compte Konbit suffit (le profil vendeur est créé
// automatiquement à la première offre, voir PublishOffer).
export default async function PublishPage() {
  const names = await getCommuneNames();
  const communes = Object.entries(names)
    .map(([slug, name]) => ({ slug, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return (
    <>
      <PageHeader title="Pibliye yon òf" subtitle="Gratis · kliyan yo kontakte w dirèk" back />
      <PublishOffer communes={communes} />
    </>
  );
}
