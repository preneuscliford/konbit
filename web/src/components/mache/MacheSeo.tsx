import Link from "next/link";
import JsonLd from "@/components/seo/JsonLd";
import {
  macheHref,
  OFFER_CATEGORIES,
  offerCategory,
  TOP_COMMUNES,
} from "@/lib/mache";

// Bas des pages du mache pour Google et les visiteurs : liens vers les pages
// métier et ville (maillage interne) et questions fréquentes. Les gens
// cherchent en français et en anglais (« marketplace Haïti », « plombier
// Delmas », « Haiti marketplace ») autant qu'en kreyòl.

export function MacheLinks({
  category = "",
  names,
}: {
  category?: string;
  names: Record<string, string>;
}) {
  const c = category ? offerCategory(category) : null;
  const towns = TOP_COMMUNES.filter((slug) => names[slug]);
  const link = "text-[15px] text-stone-700 hover:text-brand hover:underline";

  return (
    <section className="border-t border-stone-200 px-4 py-8">
      <h2 className="text-lg font-extrabold text-stone-900">
        {c ? `${c.label} pa vil` : "Mache a pa vil"}
      </h2>
      <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
        {towns.map((slug) => (
          <li key={slug}>
            <Link href={macheHref(category, slug)} className={link}>
              {c ? `${c.fr} à ${names[slug]}` : `Sèvis ak pwodui nan ${names[slug]}`}
            </Link>
          </li>
        ))}
      </ul>

      {!c && (
        <>
          <h2 className="mt-8 text-lg font-extrabold text-stone-900">
            Tout kategori yo
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
            {OFFER_CATEGORIES.map((k) => (
              <li key={k.value}>
                <Link href={macheHref(k.value, "")} className={link}>
                  {k.fr} en Haïti
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const FAQ = [
  {
    q: "Kisa Mache Konbit 509 ye?",
    a: "Se mache an liy kominote ayisyen an. Moun ki bay sèvis (plonbye, elektrisyen, kwafè, pwofesè, grafis, trètè…) ak moun ki vann pwodui pibliye òf yo ak pri a, komin yo ak disponiblite yo. Ou kontakte yo dirèk sou WhatsApp. Li gratis.",
  },
  {
    q: "Existe-t-il une marketplace en Haïti pour acheter, vendre et trouver des services ?",
    a: "Oui : Mache Konbit 509 est une marketplace haïtienne gratuite. Particuliers, indépendants et entreprises y publient leurs services et produits avec leur prix (fixe, à l'heure, à la journée), leur zone et leurs disponibilités, dans toutes les communes d'Haïti. Les clients contactent le vendeur directement par WhatsApp, sans commission.",
  },
  {
    q: "Kijan pou m vann oswa ofri sèvis mwen?",
    a: "Kreye yon kont Konbit 509 (gratis), klike « Pibliye yon òf », mete yon tit, kategori a, pri a ak yon foto, epi nimewo WhatsApp ou. Ou pa bezwen fich biznis.",
  },
  {
    q: "Is there an online marketplace in Haiti?",
    a: "Yes. Mache by Konbit 509 is a free Haiti marketplace to find local services (plumbers, electricians, hairdressers, tutors, graphic designers, caterers) and products in every commune of Haiti, with prices and direct WhatsApp contact. Haitians abroad can also find services for their family back home.",
  },
  {
    q: "Èske Konbit 509 pran kòb sou vant yo?",
    a: "Non. Konbit 509 pa pran komisyon e li pa manyen lajan an : kliyan an ak vandè a antann yo dirèkteman. Toujou verifye travay la oswa pwodui a anvan w peye.",
  },
];

export function MacheFaq() {
  return (
    <section className="border-t border-stone-200 px-4 py-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
      <h2 className="text-lg font-extrabold text-stone-900">
        Kesyon yo poze souvan
      </h2>
      <div className="mt-4 space-y-5">
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="font-bold text-stone-900">{f.q}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-stone-600">
              {f.a}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
