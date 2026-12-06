import type { Metadata } from "next";
import { Suspense } from "react";
import ArticleEditor from "@/components/article/ArticleEditor";
import PageHeader from "@/components/shell/PageHeader";
import { getCommuneNames } from "@/lib/data";

export const metadata: Metadata = {
  title: "Ekri yon atik",
  robots: { index: false },
};

// Écrire (ou modifier, ?modifye=<id>) un article : texte long lisible sur le
// site, résumé dans le fil.
export default async function ArticleComposePage() {
  const names = await getCommuneNames();
  const communes = Object.entries(names)
    .map(([slug, name]) => ({ slug, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return (
    <>
      <PageHeader title="Ekri yon atik" back />
      {/* Brouillon et paramètre ?modifye lus dans le navigateur. */}
      <Suspense
        fallback={
          <div className="mx-auto my-16 h-8 w-8 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
        }
      >
        <ArticleEditor communes={communes} />
      </Suspense>
    </>
  );
}
