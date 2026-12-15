import type { Metadata } from "next";
import Link from "next/link";
import PowerChart from "@/components/purchasing/PowerChart";
import PurchasingCalculator from "@/components/purchasing/PurchasingCalculator";
import { AppButton } from "@/components/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import {
  dollarPowerChange,
  dollarsInTodayGourdes,
  formatMonth,
  formatPercent,
  formatSignedPercent,
  getPurchasingPage,
  gourdePowerChange,
  type MonthPoint,
  type PurchasingPage,
} from "@/lib/purchasing";
import { formatRate } from "@/lib/rates-format";
import { SITE_URL } from "@/lib/site";

// Pouvoir d'achat en Haïti : croise le taux de référence BRH et l'indice des
// prix IHSI. Règle : décrire le passé avec les chiffres publiés ; jamais de
// conseil ni de prévision. Requêtes visées : « pouvoir d'achat Haïti »,
// « valeur du dollar en Haïti », « pouvwa acha ».

const PATH = "/pouvwa-acha";
const IHSI = "https://ihsi.gouv.ht/statistiques/statistiques_economiques/ipc";
const BRH = "https://www.brh.ht/evolution-du-taux-de-change/";

const FAQ = [
  {
    q: "Poukisa 100 dola achte mwens pase avan ?",
    a: "Paske de bagay pa mache ansanm. Depi 2023, to dola a rete prèske menm jan (anviwon 130 goud pou 1 dola), alòske pri pwodui yo an Ayiti kontinye monte chak mwa. Lè w chanje 100 dola, ou jwenn prèske menm kantite goud, men goud sa yo achte mwens bagay.",
  },
  {
    q: "Kijan kalkil la fèt ?",
    a: "Nou pran to referans BRH mwa a (mwayèn tout jou yo) pou chanje dola an goud, epi nou sèvi ak Endis Pri Konsomasyon IHSI a pou wè konbyen pri yo monte depi mwa sa a. Egzanp : si pri yo monte 20 %, sa 1 000 goud te achte koute 1 200 goud kounye a.",
  },
  {
    q: "Èske se menm bagay pou tout moun ?",
    a: "Non. Endis IHSI a se yon mwayèn pou tout peyi a, sou yon panye pwodui ak sèvis. Pri manje, lwaye oswa transpò kapab monte plis oswa mwens kote w ye. Epi to mache a (P2P, kanbis) kapab diferan de to BRH la.",
  },
  {
    q: "Quel est le pouvoir d'achat du dollar en Haïti ?",
    a: "Cette page calcule ce que 100 dollars américains permettaient d'acheter en Haïti chaque mois depuis 2018, en combinant le taux de référence de la Banque de la République d'Haïti (BRH) et l'indice des prix à la consommation de l'IHSI. Le calculateur permet de choisir une somme, en dollars ou en gourdes, et un mois de départ.",
  },
  {
    q: "Èske paj sa a di sa ki pral pase ?",
    a: "Non. Paj sa a sèvi sèlman ak chif BRH ak IHSI te deja pibliye yo. Li pa fè okenn prediksyon e li pa bay konsèy finansye.",
  },
];

function yearAgo(r: PurchasingPage): MonthPoint | undefined {
  const [y, m] = r.latest.period.split("-");
  return r.months.find((p) => p.period === `${Number(y) - 1}-${m}`);
}

function describe(r: PurchasingPage | null): string {
  const before = r && yearAgo(r);
  if (!r || !before)
    return "Pouvwa acha an Ayiti : sa 100 dola ak 1 000 goud achte jodi a konpare ak avan, dapre BRH ak IHSI. Pouvoir d'achat en Haïti.";
  const d = dollarPowerChange(before, r.latest);
  return `${formatMonth(r.latest.period)} : 100 dola achte ${formatPercent(Math.abs(d))} ${d < 0 ? "mwens" : "plis"} an Ayiti pase yon ane anvan (BRH, IHSI). Kalkilatè, istorik depi 2018. Pouvoir d'achat en Haïti.`;
}

async function load(): Promise<PurchasingPage | null> {
  try {
    return await getPurchasingPage();
  } catch {
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const r = await load();
  return {
    title: { absolute: "Pouvoir d'achat en Haïti : dollar, gourde et inflation | Pouvwa acha" },
    description: describe(r),
    alternates: { canonical: PATH },
    keywords: [
      "pouvwa acha",
      "pouvoir d'achat Haïti",
      "valeur du dollar en Haïti",
      "100 dollars en gourdes",
      "inflation et taux de change Haïti",
      "Haiti purchasing power",
      "calculateur inflation Haïti",
    ],
    openGraph: { title: "Pouvwa acha an Ayiti", description: describe(r), url: PATH, type: "website" },
  };
}

function jsonLd(r: PurchasingPage | null) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}${PATH}`,
        url: `${SITE_URL}${PATH}`,
        name: "Pouvwa acha an Ayiti",
        description: describe(r),
        inLanguage: ["ht", "fr"],
        ...(r?.updatedAt ? { dateModified: r.updatedAt } : {}),
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "FAQPage",
        mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
}

const g = (v: number) => formatRate(Math.round(v), 0);

export default async function PouvwaAchaPage() {
  const r = await load();
  const before = r ? yearAgo(r) : undefined;
  const usd = r && before ? dollarPowerChange(before, r.latest) : null;
  const htg = r && before ? gourdePowerChange(before, r.latest) : null;
  // Même mois chaque année, du plus récent au plus ancien.
  const yearly = r
    ? r.months.filter((m) => m.period.slice(5) === r.latest.period.slice(5)).reverse()
    : [];

  return (
    <>
      <JsonLd data={jsonLd(r)} />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
          <p className="text-sm font-bold uppercase tracking-wider text-white/70">BRH · IHSI</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Pouvwa acha an Ayiti</h1>
          <p className="mt-3 max-w-2xl text-white/80">
            Sa dola ak goud ou yo achte jodi a, konpare ak avan : to BRH la ak pri IHSI yo, mwa pa mwa.{" "}
            <span lang="fr">Pouvoir d&apos;achat en Haïti.</span>
          </p>

          {r && before && usd !== null && htg !== null ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 text-[#0b1766] shadow-lg">
                <p className="text-sm font-semibold text-[#4a5590]">100 dola · sou 1 an</p>
                <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight lg:text-5xl">{formatSignedPercent(usd)}</p>
                <p className="mt-2 text-sm font-semibold text-[#4a5590]">
                  An {formatMonth(r.latest.period)}, 100 dola = {g(100 * r.latest.fx)} G. Pou achte menm bagay ak 100 dola an{" "}
                  {formatMonth(before.period)}, fò w ta gen {formatRate((100 * (r.latest.index / before.index) * before.fx) / r.latest.fx, 0)} dola.
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
                <p className="text-sm font-semibold text-white/80">1 000 goud · sou 1 an</p>
                <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight lg:text-5xl">{formatSignedPercent(htg)}</p>
                <p className="mt-2 text-sm font-semibold text-white/80">
                  Sa 1 000 G te achte an {formatMonth(before.period)} koute {g(1000 * (r.latest.index / before.index))} G an{" "}
                  {formatMonth(r.latest.period)}.
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-8 rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">Done yo pa disponib kounye a. Eseye ankò pita.</p>
          )}

          {r && (
            <p className="mt-4 text-sm text-white/70">
              Dènye mwa ki gen to BRH ak endis IHSI : {formatMonth(r.latest.period)}.
            </p>
          )}
        </div>
      </section>

      {r && (
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Kalkile pou ou menm</h2>
          <p className="mt-1 text-stone-600">Chwazi yon kantite ak yon mwa : n ap montre w sa li vo an {formatMonth(r.latest.period)}.</p>
          <div className="mt-5">
            <PurchasingCalculator months={r.months} />
          </div>

          <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Sa 100 dola te achte, mwa pa mwa</h2>
          <p className="mt-1 text-stone-600">
            100 dola chanje chak mwa, an goud {formatMonth(r.latest.period)} (pri jodi a). Pi wo liy pwentiye a, se mwa kote 100
            dola te achte plis pase jodi a.
          </p>
          <div className="mt-5 rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm sm:p-6">
            <PowerChart months={r.months} />
          </div>

          <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Chak ane, menm mwa a</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-surface shadow-sm">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                To BRH, valè 100 dola an goud, ak sa li vo an goud {formatMonth(r.latest.period)}, pou chak ane
              </caption>
              <thead className="border-b border-stone-200 text-stone-500">
                <tr>
                  <th scope="col" className="px-3 py-3 font-semibold sm:px-4">Mwa</th>
                  <th scope="col" className="hidden whitespace-nowrap px-3 py-3 text-right font-semibold sm:table-cell sm:px-4">To BRH</th>
                  <th scope="col" className="hidden whitespace-nowrap px-3 py-3 text-right font-semibold sm:table-cell sm:px-4">100 $ =</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Vo jodi a</th>
                  <th scope="col" className="whitespace-nowrap px-3 py-3 text-right font-semibold sm:px-4">Pouvwa acha</th>
                </tr>
              </thead>
              <tbody>
                {yearly.map((m) => {
                  const change = dollarPowerChange(m, r.latest);
                  return (
                    <tr key={m.period} className="border-b border-stone-100 last:border-0">
                      <th scope="row" className="whitespace-nowrap px-3 py-2.5 font-medium capitalize text-stone-800 sm:px-4">
                        {formatMonth(m.period)}
                        {m.derived && <span className="text-stone-400">*</span>}
                      </th>
                      <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-stone-700 sm:table-cell sm:px-4">
                        {formatRate(m.fx, 2)}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-stone-700 sm:table-cell sm:px-4">{g(100 * m.fx)} G</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums text-stone-900 sm:px-4">
                        {g(dollarsInTodayGourdes(100, m, r.latest))} G
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-stone-700 sm:px-4">
                        {m.period === r.latest.period ? "—" : formatSignedPercent(change)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-stone-500">
            « Pouvwa acha » : sa 100 dola jodi a achte konpare ak 100 dola mwa sa a. Egzanp : −40 % vle di jodi a 100 dola achte 40 %
            mwens.
            {r.derivedCount > 0 && " * Mwa kote IHSI pa t bay endis jeneral la : nou kalkile l apati glisman anyèl IHSI pibliye a."}
          </p>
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
          <AppButton campaign="pouvwa-acha" />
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
          Sous : Bank Repiblik Dayiti (BRH),{" "}
          <a href={BRH} className="text-brand hover:underline" rel="noopener">
            to referans, mwayèn chak mwa
          </a>{" "}
          ; Enstiti Ayisyen Estatistik ak Enfòmatik (IHSI),{" "}
          <a href={IHSI} className="text-brand hover:underline" rel="noopener">
            Endis Pri Konsomasyon (IPC)
          </a>
          . Konbit 509 verifye chif yo anvan li montre yo. Chif yo la pou enfòmasyon sèlman : se pa yon konsèy finansye ni yon
          prediksyon.
        </p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/enflasyon" className="text-brand hover:underline">
            Enflasyon an Ayiti →
          </Link>
          <Link href="/transfe" className="text-brand hover:underline">
            Transfè dyaspora a →
          </Link>
          <Link href="/to-dola" className="text-brand hover:underline">
            To dola jodi a →
          </Link>
        </p>
      </section>
    </>
  );
}
