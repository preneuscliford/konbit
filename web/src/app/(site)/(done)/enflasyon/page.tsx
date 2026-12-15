import type { Metadata } from "next";
import Link from "next/link";
import InflationChart from "@/components/inflation/InflationChart";
import { AppButton } from "@/components/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import {
  formatMonth,
  formatPercent,
  formatSignedPercent,
  getInflationPage,
  type InflationPage,
} from "@/lib/inflation";
import { formatRate } from "@/lib/rates-format";
import { SITE_URL } from "@/lib/site";

// Enflasyon an Ayiti : indice des prix à la consommation (IPC) de l'IHSI.
// Règle : décrire les chiffres publiés, avec la source et le mois ; jamais
// de conseil ni de prévision. Requêtes visées : « enflasyon Ayiti »,
// « inflation Haïti », « taux d'inflation Haïti 2026 », « IPC IHSI ».

const PATH = "/enflasyon";
const IHSI = "https://ihsi.gouv.ht/statistiques/statistiques_economiques/ipc";

const FAQ = [
  {
    q: "Kisa enflasyon an ye ?",
    a: "Enflasyon se lè pri bagay moun achte yo ap monte an jeneral. Lè nou di enflasyon an se 16 % sou yon ane, sa vle di an mwayèn, menm panye pwodui ak sèvis yo koute 16 % pi chè pase menm mwa a ane pase.",
  },
  {
    q: "Ki kote chif sa yo soti ?",
    a: "Yo soti nan Enstiti Ayisyen Estatistik ak Enfòmatik (IHSI), ki kalkile Endis Pri Konsomasyon an (IPC) chak mwa e ki pibliye l nan bilten « Le Coin de l'IPC ». Konbit 509 li chif yo chak jou sou sit IHSI a, li verifye yo, epi li montre yo tèl jan yo ye.",
  },
  {
    q: "Kisa « pwodui lokal » ak « pwodui enpòte » vle di ?",
    a: "IHSI separe pri pwodui ki fèt an Ayiti ak pri pwodui ki soti lòt peyi. Konsa ou ka wè si se pri pwodui lokal oswa pwodui enpòte ki plis monte.",
  },
  {
    q: "Quel est le taux d'inflation en Haïti ?",
    a: "Cette page affiche le dernier taux d'inflation publié par l'Institut Haïtien de Statistique et d'Informatique (IHSI) : la variation sur un an de l'indice des prix à la consommation (IPC), pour l'ensemble, les produits locaux, les produits importés et les cinq régions du pays, avec l'historique depuis 2019.",
  },
  {
    q: "Èske paj sa a di sa pri yo pral fè ?",
    a: "Non. Paj sa a montre sèlman chif IHSI te deja pibliye yo. Li pa fè okenn prediksyon e li pa bay konsèy finansye.",
  },
];

function describe(r: InflationPage | null): string {
  if (!r) return "Enflasyon an Ayiti : to enflasyon IHSI (IPC), pwodui lokal ak enpòte, rejyon yo, istorik. Taux d'inflation en Haïti.";
  return `Enflasyon an Ayiti ${formatMonth(r.period)} : ${formatPercent(r.yoy)} sou yon ane (IHSI). Pwodui lokal ak enpòte, 5 rejyon, istorik depi 2019. Taux d'inflation en Haïti.`;
}

async function load(): Promise<InflationPage | null> {
  try {
    return await getInflationPage();
  } catch {
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const r = await load();
  return {
    title: { absolute: "Inflation en Haïti : taux IHSI du mois (IPC) | Enflasyon" },
    description: describe(r),
    alternates: { canonical: PATH },
    keywords: [
      "enflasyon Ayiti",
      "inflation Haïti",
      "taux d'inflation Haïti",
      "inflation Haïti 2026",
      "IPC Haïti",
      "IPC IHSI",
      "indice des prix à la consommation Haïti",
      "pouvoir d'achat Haïti",
      "Haiti inflation rate",
    ],
    openGraph: {
      title: "Enflasyon an Ayiti",
      description: describe(r),
      url: PATH,
      type: "website",
    },
  };
}

function jsonLd(r: InflationPage | null) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}${PATH}`,
        url: `${SITE_URL}${PATH}`,
        name: "Enflasyon an Ayiti",
        description: describe(r),
        inLanguage: ["ht", "fr"],
        ...(r?.updatedAt ? { dateModified: r.updatedAt } : {}),
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Dataset",
        name: "Inflation en Haïti (IPC, IHSI)",
        description:
          "Variation sur un an de l'indice des prix à la consommation en Haïti : ensemble, produits locaux, produits importés, et indices des cinq régions.",
        url: `${SITE_URL}${PATH}`,
        creator: { "@type": "Organization", name: "Institut Haïtien de Statistique et d'Informatique (IHSI)", url: "https://ihsi.gouv.ht" },
        isBasedOn: IHSI,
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

function Delta({ before, label }: { before: number | null; label: string }) {
  if (before === null) return null;
  return (
    <p className="text-sm font-semibold text-[#4a5590]">
      {label} : {formatPercent(before)}
    </p>
  );
}

const num = (v: number | null, digits = 1) => (v === null ? "—" : formatRate(v, digits));

export default async function EnflasyonPage() {
  const r = await load();
  const recent = r ? r.months.filter((m) => m.global !== null).slice(-13).reverse() : [];

  return (
    <>
      <JsonLd data={jsonLd(r)} />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
          <p className="text-sm font-bold uppercase tracking-wider text-white/70">IPC · IHSI</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Enflasyon an Ayiti</h1>
          <p className="mt-3 max-w-2xl text-white/80">
            Kijan pri yo chanje, dapre chif Enstiti Ayisyen Estatistik ak Enfòmatik (IHSI).{" "}
            <span lang="fr">Taux d&apos;inflation en Haïti, publié par l&apos;IHSI.</span>
          </p>

          {r ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 text-[#0b1766] shadow-lg">
                <p className="text-sm font-semibold text-[#4a5590]">Enflasyon sou yon ane · {formatMonth(r.period)}</p>
                <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">{formatPercent(r.yoy)}</p>
                <div className="mt-2 space-y-0.5">
                  <Delta before={r.yoyPrevious} label="Mwa anvan an" />
                  <Delta before={r.yoyYearAgo} label="Menm mwa a ane pase" />
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
                <p className="text-sm font-semibold text-white/80">Sou yon mwa · {formatMonth(r.period)}</p>
                <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">
                  {r.mom !== null ? formatSignedPercent(r.mom) : "—"}
                </p>
                {r.index !== null && (
                  <p className="mt-2 text-sm font-semibold text-white/80">
                    Endis jeneral : {formatRate(r.index, 1)} (baz 100 an 2017-2018)
                  </p>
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
              Dènye mwa IHSI pibliye : {formatMonth(r.period)}. IHSI pibliye chif yo chak mwa, apeprè yon mwa apre.
            </p>
          )}
        </div>
      </section>

      {r && (
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          {r.purchase.length > 0 && (
            <>
              <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Sa 1 000 goud vo jodi a</h2>
              <p className="mt-1 text-stone-600">
                Pou achte menm panye pwodui ak sèvis yo an {formatMonth(r.period)}, men konbyen sa t ap koute :
              </p>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {r.purchase.map((p) => (
                  <li key={p.from} className="rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm">
                    <p className="text-sm text-stone-500">
                      1 000 G an <span className="font-semibold text-stone-700">{formatMonth(p.from)}</span>
                    </p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-stone-900">
                      {formatRate(Math.round(p.cost), 0)} G
                    </p>
                    <p className="text-sm text-stone-500">an {formatMonth(r.period)}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-stone-500">
                Kalkil : 1 000 G × endis jeneral {formatMonth(r.period)} ÷ endis jeneral mwa depa a (IHSI). Se yon mwayèn pou tout
                peyi a ; pri chak pwodui ka chanje plis oswa mwens.
              </p>
            </>
          )}

          <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Istorik enflasyon an</h2>
          <p className="mt-1 text-stone-600">Chanjman pri yo sou 12 mwa, chak mwa, an pousan.</p>
          <div className="mt-5 rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm sm:p-6">
            <InflationChart months={r.months} />
          </div>

          <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Enflasyon chak mwa</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-surface shadow-sm">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Enflasyon sou yon ane pou 13 dènye mwa yo, total, pwodui lokal ak pwodui enpòte</caption>
              <thead className="border-b border-stone-200 text-stone-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Mwa</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Total</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Lokal</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Enpòte</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((m) => (
                  <tr key={m.period} className="border-b border-stone-100 last:border-0">
                    <th scope="row" className="whitespace-nowrap px-4 py-2.5 font-medium capitalize text-stone-800">
                      {formatMonth(m.period)}
                    </th>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right sm:px-4 font-semibold tabular-nums text-stone-900">{num(m.global)} %</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right sm:px-4 tabular-nums text-stone-700">{num(m.local)} %</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right sm:px-4 tabular-nums text-stone-700">{num(m.imported)} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {r.regionPeriod && (
            <>
              <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Enflasyon pa rejyon</h2>
              <p className="mt-1 text-stone-600">{formatMonth(r.regionPeriod)}, dapre IHSI.</p>
              <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-surface shadow-sm">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Endis pri ak enflasyon pou 5 rejyon IHSI yo</caption>
                  <thead className="border-b border-stone-200 text-stone-500">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">Rejyon</th>
                      <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Sou 1 ane</th>
                      <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Sou 1 mwa</th>
                      <th scope="col" className="hidden whitespace-nowrap px-3 py-3 text-right font-semibold sm:table-cell sm:px-4">Endis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.regions.map((g) => (
                      <tr key={g.slug} className="border-b border-stone-100 last:border-0">
                        <th scope="row" className="px-3 py-2.5 font-medium text-stone-800 sm:px-4">
                          {g.name}
                          <span className="block text-xs font-normal text-stone-500">{g.detail}</span>
                        </th>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right sm:px-4 font-semibold tabular-nums text-stone-900">
                          {g.yoy !== null ? formatPercent(g.yoy) : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right sm:px-4 tabular-nums text-stone-700">
                          {g.mom !== null ? formatSignedPercent(g.mom) : "—"}
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-2.5 text-right sm:table-cell sm:px-4 tabular-nums text-stone-700">{num(g.index)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
          <AppButton campaign="enflasyon" />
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
          Sous : Enstiti Ayisyen Estatistik ak Enfòmatik (IHSI),{" "}
          <a href={IHSI} className="text-brand hover:underline" rel="noopener">
            Endis Pri Konsomasyon (IPC)
          </a>{" "}
          ak bilten « Le Coin de l&apos;IPC ». Konbit 509 verifye chif yo (mwa yo, kalkil varyasyon yo) anvan li montre yo.
          Chif yo la pou enfòmasyon sèlman : se pa yon konsèy finansye ni yon prediksyon.
        </p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/pouvwa-acha" className="text-brand hover:underline">
            Pouvwa acha →
          </Link>
          <Link href="/to-dola" className="text-brand hover:underline">
            To dola jodi a →
          </Link>
          <Link href="/transfe" className="text-brand hover:underline">
            Transfè dyaspora a →
          </Link>
          <Link href="/mache" className="text-brand hover:underline">
            Mache : sèvis ak pwodui →
          </Link>
          <Link href="/konbit" className="text-brand hover:underline">
            Konbit an Ayiti →
          </Link>
        </p>
      </section>
    </>
  );
}
