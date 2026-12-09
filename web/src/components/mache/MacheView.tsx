import Link from "next/link";
import JsonLd from "@/components/seo/JsonLd";
import { getCommuneNames, getOffers } from "@/lib/data";
import { macheHref, OFFER_CATEGORIES, offerCategory } from "@/lib/mache";
import { SITE_URL } from "@/lib/site";
import CommuneSelect from "./CommuneSelect";
import OfferCard from "./OfferCard";

// Liste du mache : recherche, catégories, commune, puis la grille d'offres.
// Utilisée par /mache, /mache/<kategori> et /mache/<kategori>/<komin>.
export default async function MacheView({
  category = "",
  commune = "",
  q = "",
  h1,
  intro,
  after,
}: {
  category?: string;
  commune?: string;
  q?: string;
  // Titre principal de la page (le <h1>, avec les mots cherchés) et
  // présentation courte ; « after » : liens et FAQ sous la grille.
  h1: string;
  intro?: string;
  after?: React.ReactNode;
}) {
  const [names, offers] = await Promise.all([
    getCommuneNames(),
    getOffers({
      category: category || undefined,
      commune: commune || undefined,
      q: q || undefined,
    }),
  ]);
  const communes = Object.entries(names)
    .map(([slug, name]) => ({ slug, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const place = commune ? (names[commune] ?? commune) : "";

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
      active
        ? "border-brand bg-brand text-white"
        : "border-stone-300 text-stone-700 hover:bg-stone-50"
    }`;

  // Liste structurée pour Google (pages de catégorie et de commune).
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: offers.slice(0, 30).map((o, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}/b/${o.seller.slug}/atik/${o.id}`,
      name: o.name,
    })),
  };

  return (
    <>
      {offers.length > 0 && !q && <JsonLd data={itemList} />}

      <div className="px-4 pt-4">
        <h1 className="text-[22px] font-extrabold leading-tight tracking-tight text-stone-900">
          {h1}
        </h1>
        {intro && (
          <p className="mt-1.5 text-[15px] leading-relaxed text-stone-600">
            {intro}
          </p>
        )}
      </div>

      <form action="/mache" className="border-b border-stone-200 px-4 pt-3">
        <label className="flex items-center gap-2 rounded-full border border-stone-300 bg-surface px-4 py-2.5 focus-within:border-brand">
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="h-5 w-5 shrink-0 text-stone-400"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="sr-only">Chèche</span>
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={60}
            placeholder="Plonbye, kwafè, logo, gato…"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-stone-900 outline-none placeholder:text-stone-400"
          />
        </label>
        <div className="flex items-center justify-between gap-3 py-3">
          <CommuneSelect communes={communes} value={commune} category={category} />
          <Link
            href="/mache/pibliye"
            className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-bold text-white hover:opacity-90"
          >
            + Pibliye yon òf
          </Link>
        </div>
      </form>

      <nav
        aria-label="Kategori"
        className="flex gap-2 overflow-x-auto border-b border-stone-200 px-4 py-3 [scrollbar-width:none]"
      >
        <Link href={macheHref("", commune)} className={chip(!category)}>
          Tout
        </Link>
        {OFFER_CATEGORIES.map((c) => (
          <Link
            key={c.value}
            href={macheHref(c.value, commune)}
            className={chip(category === c.value)}
          >
            {c.label}
          </Link>
        ))}
      </nav>

      {q && (
        <p className="px-4 pt-4 text-sm text-stone-600">
          {offers.length} rezilta pou « <strong>{q}</strong> »
          {" · "}
          <Link href={macheHref(category, commune)} className="font-semibold text-brand">
            Efase
          </Link>
        </p>
      )}

      {offers.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="font-bold text-stone-900">
            {q || category || commune
              ? "Poko gen òf pou chwa sa a."
              : "Poko gen òf nan mache a."}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-stone-600">
            {category
              ? `Ou bay sèvis « ${offerCategory(category).label} »${place ? ` nan ${place}` : ""}? Se ou ki ka premye a.`
              : "Ou gen yon sèvis oswa yon pwodui? Pibliye l gratis, kliyan yo kontakte w dirèk."}
          </p>
          <Link
            href="/mache/pibliye"
            className="mt-5 inline-block rounded-full bg-brand px-6 py-3 font-bold text-white hover:opacity-90"
          >
            Pibliye yon òf
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 p-3 sm:gap-4 sm:p-4">
          {offers.map((o, i) => (
            <OfferCard
              key={o.id}
              offer={o}
              priority={i < 2}
              communeName={names[o.seller.commune_slug] ?? o.seller.commune_slug}
            />
          ))}
        </div>
      )}

      {after}
    </>
  );
}
