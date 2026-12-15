import type { Metadata } from "next";
import Link from "next/link";
import RemitChart from "@/components/remit/RemitChart";
import { AppButton } from "@/components/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import { formatRate } from "@/lib/rates-format";
import {
  formatCount,
  formatDollars,
  formatMonth,
  formatPercent,
  formatSignedPercent,
  getRemitPage,
  type CountryShare,
  type RemitPage,
} from "@/lib/remit";
import { SITE_URL } from "@/lib/site";

// Transferts de la diaspora vers Haïti, d'après la BRH (maisons de
// transfert). Règle : décrire les chiffres publiés, avec la source et le
// mois ; jamais de conseil ni de prévision. Requêtes visées : « transfert
// Haïti », « transferts diaspora Haïti », « Haiti remittances », « lajan
// dyaspora voye ».

const PATH = "/transfe";
const BRH = "https://www.brh.ht/statistiques/bdp-et-commerce-exterieur/";

const FAQ = [
  {
    q: "Konbyen lajan dyaspora a voye an Ayiti ?",
    a: "Dapre Bank Repiblik Dayiti (BRH), se plizyè santèn milyon dola chak mwa ki rantre an Ayiti atravè mezon transfè yo, e plis pase 5 milya dola sou yon ane. Paj sa a montre dènye chif BRH pibliye yo, mwa pa mwa, depi oktòb 2017.",
  },
  {
    q: "Ki peyi ki voye plis lajan an Ayiti ?",
    a: "Etazini, byen lwen devan : apeprè 8 dola sou 10 ki rantre soti la. Apre sa gen Kanada, Lafrans, Repiblik Dominikèn ak Chili. Tablo « Kote lajan an soti » a bay pousantaj chak peyi sou 12 dènye mwa yo.",
  },
  {
    q: "Èske chif sa yo konte tout lajan ki rantre ?",
    a: "Non. BRH konte sèlman transfè ki pase nan mezon transfè yo. Lajan ki pase pa vire bank, pa aplikasyon kèk lòt sèvis, oswa lajan moun pote nan men yo pa ladan l. Kantite total la kapab pi gwo.",
  },
  {
    q: "Combien la diaspora envoie-t-elle en Haïti ?",
    a: "Selon la Banque de la République d'Haïti (BRH), les transferts reçus via les maisons de transfert se comptent en centaines de millions de dollars par mois et dépassent 5 milliards de dollars sur une année. Cette page affiche les derniers chiffres publiés, mois par mois depuis octobre 2017, avec les pays d'origine.",
  },
  {
    q: "Èske paj sa a di sa ki pral pase ?",
    a: "Non. Paj sa a montre sèlman chif BRH te deja pibliye yo. Li pa fè okenn prediksyon e li pa bay konsèy finansye.",
  },
];

function describe(r: RemitPage | null): string {
  if (!r) return "Transfè dyaspora a an Ayiti dapre BRH : kantite lajan chak mwa, peyi kote l soti, istorik. Transferts de la diaspora vers Haïti.";
  return `Transfè resevwa an Ayiti ${formatMonth(r.period)} : ${formatDollars(r.received)} dola (BRH). Sou 12 mwa : ${formatDollars(r.last12.received)} dola. Peyi kote l soti, istorik depi 2017. Transferts de la diaspora vers Haïti.`;
}

async function load(): Promise<RemitPage | null> {
  try {
    return await getRemitPage();
  } catch {
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const r = await load();
  return {
    title: { absolute: "Transferts de la diaspora vers Haïti : chiffres BRH | Transfè" },
    description: describe(r),
    alternates: { canonical: PATH },
    keywords: [
      "transfè dyaspora",
      "transferts Haïti",
      "transferts de la diaspora Haïti",
      "transfert d'argent Haïti",
      "Haiti remittances",
      "remittances to Haiti",
      "BRH transferts",
      "transferts sans contrepartie",
    ],
    openGraph: {
      title: "Transfè dyaspora a an Ayiti",
      description: describe(r),
      url: PATH,
      type: "website",
    },
  };
}

function jsonLd(r: RemitPage | null) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}${PATH}`,
        url: `${SITE_URL}${PATH}`,
        name: "Transfè dyaspora a an Ayiti",
        description: describe(r),
        inLanguage: ["ht", "fr"],
        ...(r?.updatedAt ? { dateModified: r.updatedAt } : {}),
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Dataset",
        name: "Transferts de la diaspora vers Haïti (BRH)",
        description:
          "Transferts reçus de l'étranger et expédiés à l'étranger via les maisons de transfert, en dollars américains, par mois et par pays.",
        url: `${SITE_URL}${PATH}`,
        creator: { "@type": "Organization", name: "Banque de la République d'Haïti (BRH)", url: "https://www.brh.ht" },
        isBasedOn: BRH,
        spatialCoverage: { "@type": "Place", name: "Haïti" },
        ...(r ? { temporalCoverage: `${r.months[0].period}/${r.period}` } : {}),
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
}

// Barres horizontales : les principaux pays, le reste regroupé dans « Lòt ».
function Shares({ items, top, label }: { items: CountryShare[]; top: number; label: string }) {
  const head = items.slice(0, top);
  const rest = items.slice(top);
  const rows = rest.length
    ? [
        ...head,
        {
          slug: "lot",
          name: `Lòt (${rest.length})`,
          amount: rest.reduce((s, c) => s + c.amount, 0),
          share: rest.reduce((s, c) => s + c.share, 0),
        },
      ]
    : head;
  const max = Math.max(...rows.map((c) => c.share));
  return (
    <ul className="space-y-3" aria-label={label}>
      {rows.map((c) => (
        <li key={c.slug}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium text-stone-800">{c.name}</span>
            <span className="whitespace-nowrap tabular-nums text-stone-600">
              <span className="font-semibold text-stone-900">{formatPercent(c.share)}</span> · {formatDollars(c.amount)} $
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-stone-100">
            <div
              className="h-2 rounded-full bg-[#1E40C8] dark:bg-[#4D74FF]"
              style={{ width: `${Math.max(0.8, (c.share / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function TransfePage() {
  const r = await load();
  const yoy = r && r.receivedYearAgo ? (r.received / r.receivedYearAgo - 1) * 100 : null;
  const yoy12 = r && r.previous12 ? (r.last12.received / r.previous12 - 1) * 100 : null;

  return (
    <>
      <JsonLd data={jsonLd(r)} />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
          <p className="text-sm font-bold uppercase tracking-wider text-white/70">BRH · USD</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Transfè dyaspora a an Ayiti</h1>
          <p className="mt-3 max-w-2xl text-white/80">
            Lajan ki rantre an Ayiti atravè mezon transfè yo, chak mwa, dapre Bank Repiblik Dayiti (BRH).{" "}
            <span lang="fr">Transferts de la diaspora vers Haïti.</span>
          </p>

          {r ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 text-[#0b1766] shadow-lg">
                <p className="text-sm font-semibold text-[#4a5590]">Transfè resevwa · {formatMonth(r.period)}</p>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <span className="whitespace-nowrap text-4xl font-extrabold tabular-nums tracking-tight lg:text-5xl">
                    {formatDollars(r.received)}
                  </span>
                  <span className="text-xl font-bold text-[#4a5590]">dola</span>
                </p>
                {r.receivedYearAgo !== null && yoy !== null && (
                  <p className="mt-2 text-sm font-semibold text-[#4a5590]">
                    {formatSignedPercent(yoy)} pa rapò ak {formatMonth(r.period).split(" ")[0]} ane pase (
                    {formatDollars(r.receivedYearAgo)})
                  </p>
                )}
                {r.count !== null && r.average !== null && (
                  <p className="mt-1 text-sm text-[#4a5590]">
                    {formatCount(r.count)} transfè · {formatRate(r.average, 0)} dola an mwayèn
                  </p>
                )}
              </div>
              <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
                <p className="text-sm font-semibold text-white/80">
                  Sou 12 mwa · {formatMonth(r.last12.from)} – {formatMonth(r.period)}
                </p>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <span className="whitespace-nowrap text-4xl font-extrabold tabular-nums tracking-tight lg:text-5xl">
                    {formatDollars(r.last12.received)}
                  </span>
                  <span className="text-xl font-bold text-white/80">dola</span>
                </p>
                {yoy12 !== null && (
                  <p className="mt-2 text-sm font-semibold text-white/80">{formatSignedPercent(yoy12)} pa rapò ak 12 mwa anvan yo</p>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-8 rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
              Done yo pa disponib kounye a. Eseye ankò pita.
            </p>
          )}

          {r && (
            <p className="mt-4 text-sm text-white/70">
              Dènye mwa BRH pibliye : {formatMonth(r.period)}. BRH mete chif yo ajou chak mwa.
            </p>
          )}
        </div>
      </section>

      {r && (
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Transfè resevwa chak mwa</h2>
          <p className="mt-1 text-stone-600">Milyon dola ameriken, atravè mezon transfè yo.</p>
          <div className="mt-5 rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm sm:p-6">
            <RemitChart months={r.months} />
          </div>

          <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Kote lajan an soti</h2>
          <p className="mt-1 text-stone-600">
            Pousantaj chak peyi, sou 12 mwa ({formatMonth(r.last12.from)} – {formatMonth(r.period)}).
          </p>
          <div className="mt-5 rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm sm:p-6">
            <Shares items={r.origins} top={7} label="Peyi kote transfè yo soti" />
          </div>

          {r.years.length > 0 && (
            <>
              <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Chak ane fiskal</h2>
              <p className="mt-1 text-stone-600">Ane fiskal la kòmanse 1ye oktòb e li fini 30 septanm.</p>
              <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-surface shadow-sm">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Transfè resevwa chak ane fiskal, ak chanjman pa rapò ak ane anvan an</caption>
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th scope="col" className="px-3 py-3 font-semibold sm:px-4">Ane fiskal</th>
                      <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Total (dola)</th>
                      <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Chanjman</th>
                      <th scope="col" className="hidden whitespace-nowrap px-3 py-3 text-right font-semibold sm:table-cell sm:px-4">
                        Kantite transfè
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.years.map((y) => (
                      <tr key={y.label} className="border-b border-stone-100 last:border-0">
                        <th scope="row" className="whitespace-nowrap px-3 py-2.5 font-medium text-stone-800 sm:px-4">
                          {y.label}
                        </th>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-stone-900 sm:px-4">
                          {formatDollars(y.received)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-stone-700 sm:px-4">
                          {y.change !== null ? formatSignedPercent(y.change) : "—"}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-stone-700 sm:table-cell sm:px-4">
                          {y.count !== null ? `${formatRate(y.count / 1e6, 1)} milyon` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {r.last12.sent > 0 && (
            <>
              <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Lajan ki soti Ayiti</h2>
              <p className="mt-1 text-stone-600">
                Sou 12 mwa, moun an Ayiti voye {formatDollars(r.last12.sent)} dola aletranje atravè mezon transfè yo, sa
                vle di {formatRate((r.last12.sent / r.last12.received) * 100, 1)} dola pou chak 100 dola ki rantre.
              </p>
              <div className="mt-5 rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm sm:p-6">
                <Shares items={r.destinations} top={5} label="Peyi kote transfè ki soti Ayiti yo ale" />
              </div>
            </>
          )}
        </section>
      )}

      <section className="mx-auto max-w-4xl px-4 pb-4 sm:px-6">
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-blue-50 p-6 sm:flex-row sm:items-center">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-stone-900">To dola a chak maten</h2>
            <p className="mt-1 text-stone-600">
              Aplikasyon Konbit 509 la voye to dola a sou telefòn ou chak jou, gratis.{" "}
              <Link href="/to-dola" className="font-semibold text-brand hover:underline">
                Wè to jodi a
              </Link>
              .
            </p>
          </div>
          <AppButton campaign="transfe" />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Kesyon moun poze</h2>
        <div className="mt-6 space-y-6">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3 className="text-lg font-bold text-stone-900">{f.q}</h3>
              <p className="mt-2 leading-relaxed text-stone-600">{f.a}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-sm leading-relaxed text-stone-500">
          Sous : Bank Repiblik Dayiti (BRH), Direksyon Afè Entènasyonal,{" "}
          <a href={BRH} className="text-brand hover:underline" rel="noopener">
            « Transferts sans contrepartie »
          </a>
          . Sèlman transfè ki pase nan mezon transfè yo. Konbit 509 verifye chif yo (total chak mwa = sòm peyi yo) anvan li
          montre yo. Chif yo la pou enfòmasyon sèlman : se pa yon konsèy finansye ni yon prediksyon.
        </p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/pouvwa-acha" className="text-brand hover:underline">
            Pouvwa acha →
          </Link>
          <Link href="/to-dola" className="text-brand hover:underline">
            To dola jodi a →
          </Link>
          <Link href="/enflasyon" className="text-brand hover:underline">
            Enflasyon an Ayiti →
          </Link>
          <Link href="/mache" className="text-brand hover:underline">
            Mache : sèvis ak pwodui →
          </Link>
        </p>
      </section>
    </>
  );
}
