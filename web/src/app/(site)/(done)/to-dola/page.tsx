import type { Metadata } from "next";
import Link from "next/link";
import RateChart from "@/components/rates/RateChart";
import { AppButton } from "@/components/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import { getBankRatesPage, type BankRatesPage } from "@/lib/banks";
import { formatKonbitDate } from "@/lib/konbit-time";
import { formatDay, formatRate, formatShortDay, getRatePage, type DayRate, type RatePage } from "@/lib/rates";
import { SITE_NAME } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

// « To dola jodi a » : taux du dollar en Haïti (BRH et marché P2P), avec
// l'historique et un graphique. Page pensée pour Google : les gens cherchent
// « to dola jodi a », « taux du dollar Haïti aujourd'hui », « taux BRH ».

const PATH = "/to-dola";

const FAQ = [
  {
    q: "Konbyen dola a ye jodi a an Ayiti ?",
    a: "Gen de to : to referans Bank Repiblik Dayiti (BRH) a, ki se to ofisyèl la, ak to mache a, sa moun peye vre pou achte dola. Paj sa a bay toude, mizajou chak èdtan, ak istorik la sou graf la anlè a.",
  },
  {
    q: "Kisa to referans BRH la ye ?",
    a: "Se to Bank Repiblik Dayiti (BRH) pibliye chak jou pou 1 dola ameriken an goud. Se li bank yo ak leta sèvi kòm referans. BRH a pibliye l menm samdi ak dimanch, men chif la pa chanje ant samdi ak lendi.",
  },
  {
    q: "Poukisa to mache a pi wo pase to BRH la ?",
    a: "Sou mache a, dola a pi ra : moun ki vann li mande plis pase to ofisyèl la. Isit la, to mache a se pi bon pri yo ofri pou vann dola sou Binance P2P. Diferans lan montre konbyen pousan dola a pi chè sou mache a pase sa BRH a di.",
  },
  {
    q: "Quel est le taux du dollar en Haïti aujourd'hui ?",
    a: "Cette page affiche le taux de référence de la Banque de la République d'Haïti (BRH), publié chaque jour, et le taux du marché (meilleure offre de vente de dollars sur Binance P2P), relevé toutes les heures, avec l'historique en graphique. Les données viennent de HaitiScope.",
  },
  {
    q: "Ki to bank yo ap achte ak vann dola a jodi a ?",
    a: "Chak jou, Bank Repiblik Dayiti (BRH) pibliye to chak bank komèsyal afiche : BNC, BUH, Capital Bank, Sogebank, Sogebel ak Unibank. « Bank la achte » se sa w resevwa lè w vann dola w ; « bank la vann » se sa w peye pou w achte dola. Tablo a anlè a montre yo, ak dat BRH la.",
  },
  {
    q: "Konbyen yon peso dominiken ye an goud ?",
    a: "BRH a pa pibliye to peso a. Isit la nou kalkile l : to referans BRH a divize pa to dola Bank Santral Dominikèn (BCRD) pibliye a. Se yon kalkil, se pa yon to ofisyèl : sa w ap jwenn sou mache a ka diferan.",
  },
  {
    q: "Kijan pou m resevwa to a chak jou ?",
    a: "Telechaje aplikasyon Konbit 509 la sou Google Play : chak maten, li voye yon notifikasyon ak to mache P2P a ak to BRH a. To a parèt tou chak jou sou paj Facebook Konbit 509 la.",
  },
];

function describe(r: RatePage | null): string {
  if (!r) return "To dola jodi a an Ayiti : to referans BRH ak to mache P2P, ak istorik. Taux du dollar en Haïti aujourd'hui.";
  const p2p = r.p2p !== null ? ` Mache P2P : ${formatRate(r.p2p)} goud.` : "";
  return `To referans BRH ${formatDay(r.brhDate, false)} : ${formatRate(r.brh)} goud pou 1 dola.${p2p} Istorik ak graf. Taux du dollar en Haïti aujourd'hui.`;
}

async function loadBanks(): Promise<BankRatesPage | null> {
  try {
    return await getBankRatesPage();
  } catch {
    return null;
  }
}

function BankRates({ b }: { b: BankRatesPage }) {
  return (
    <section className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
      <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">To bank yo jodi a</h2>
      <p className="mt-1 text-stone-600">
        Goud pou 1 dola, jan chak bank afiche l, {formatDay(b.date, false)}.{" "}
        <span lang="fr">Taux du dollar par banque.</span>
      </p>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-surface shadow-sm">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">To achte ak to vann dola chak bank komèsyal, dapre BRH</caption>
          <thead className="border-b border-stone-200 text-stone-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Bank</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Bank la achte<span className="block text-xs font-normal">sa w resevwa</span>
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Bank la vann<span className="block text-xs font-normal">sa w peye</span>
              </th>
              <th scope="col" className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Depi dènye relve</th>
            </tr>
          </thead>
          <tbody>
            {b.banks.map((x) => (
              <tr key={x.slug} className="border-b border-stone-100 last:border-0">
                <th scope="row" className="whitespace-nowrap px-4 py-2.5 font-semibold text-stone-900">
                  {x.name}
                </th>
                <td className="px-4 py-2.5 text-right tabular-nums text-stone-700">{formatRate(x.buy)}</td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-stone-900">{formatRate(x.sell)}</td>
                <td className="hidden px-4 py-2.5 text-right sm:table-cell">
                  <Change value={x.sellChange} />
                </td>
              </tr>
            ))}
            {b.brhRef !== null && (
              <tr className="bg-stone-50">
                <th scope="row" className="px-4 py-2.5 font-medium text-stone-600">To referans BRH</th>
                <td colSpan={2} className="px-4 py-2.5 text-right tabular-nums text-stone-600">
                  {formatRate(b.brhRef)}
                </td>
                <td className="hidden sm:table-cell" />
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-stone-500">
        Sous : Bank Repiblik Dayiti (BRH),{" "}
        <a href="https://www.brh.ht/taux-affiches-par-les-banques-et-les-agents-de-change-2/" className="text-brand hover:underline">
          to bank yo afiche
        </a>
        . Bank yo ka chanje to yo pandan jounen an.
      </p>

      {b.peso && (
        <div className="mt-8 rounded-2xl border border-stone-200 bg-surface p-5 shadow-sm sm:p-6">
          <h3 className="text-lg font-bold text-stone-900">Peso dominiken</h3>
          <div className="mt-3 flex flex-wrap gap-x-10 gap-y-4">
            <p>
              <span className="block text-sm text-stone-500">1 dola ameriken (BCRD)</span>
              <span className="text-2xl font-extrabold tabular-nums text-stone-900">
                {formatRate(b.peso.buy)} – {formatRate(b.peso.sell)}
              </span>{" "}
              <span className="text-stone-600">peso</span>
            </p>
            {b.peso.htgPerPeso !== null && (
              <p>
                <span className="block text-sm text-stone-500">1 peso an goud (kalkil)</span>
                <span className="text-2xl font-extrabold tabular-nums text-stone-900">≈ {formatRate(b.peso.htgPerPeso)}</span>{" "}
                <span className="text-stone-600">goud</span>
              </p>
            )}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-500">
            To dola a an peso : Banco Central de la República Dominicana (BCRD), {formatDay(b.peso.date, false)}. To peso a an goud se
            yon kalkil (to referans BRH ÷ mwayèn to BCRD a), se pa yon to ofisyèl ; sou mache a, li ka diferan.
          </p>
        </div>
      )}
    </section>
  );
}

async function load(): Promise<RatePage | null> {
  try {
    return await getRatePage();
  } catch {
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const r = await load();
  return {
    title: "To dola jodi a an Ayiti : to BRH ak mache P2P (HTG/USD)",
    description: describe(r),
    alternates: { canonical: PATH },
    keywords: [
      "to dola jodi a",
      "to dola",
      "to BRH",
      "taux du dollar Haïti",
      "taux du dollar en Haïti aujourd'hui",
      "taux BRH du jour",
      "taux du jour Unibank",
      "taux du jour Sogebank",
      "taux du jour BNC",
      "taux dollar en pesos dominicain",
      "dollar gourde",
      "HTG USD",
      "gourde dollar",
    ],
    openGraph: {
      title: "To dola jodi a an Ayiti",
      description: describe(r),
      url: PATH,
      type: "website",
    },
  };
}

function jsonLd(r: RatePage | null) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}${PATH}`,
        url: `${SITE_URL}${PATH}`,
        name: "To dola jodi a an Ayiti",
        description: describe(r),
        inLanguage: ["ht", "fr"],
        ...(r ? { dateModified: r.updatedAt } : {}),
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": `${SITE_URL}/#organization` },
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

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="text-stone-400">—</span>;
  if (Math.abs(value) < 0.005) return <span className="text-stone-500">= 0,00</span>;
  return (
    <span className="tabular-nums text-stone-700">
      {value > 0 ? "▲ +" : "▼ −"}
      {formatRate(Math.abs(value))}
    </span>
  );
}

// Tableau : les 14 dernières publications BRH, la plus récente en haut.
function recentDays(days: DayRate[]) {
  const withBrh = days.filter((d) => d.brh !== null);
  return withBrh
    .map((d, i) => ({ ...d, change: i > 0 ? d.brh! - withBrh[i - 1].brh! : null }))
    .slice(-14)
    .reverse();
}

export default async function ToDolaPage() {
  const [r, banks] = await Promise.all([load(), loadBanks()]);
  const change = r && r.brhPrevious !== null ? r.brh - r.brhPrevious : null;

  return (
    <>
      <JsonLd data={jsonLd(r)} />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
          <p className="text-sm font-bold uppercase tracking-wider text-white/70">HTG / USD</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">To dola jodi a an Ayiti</h1>
          <p className="mt-3 max-w-2xl text-white/80">
            To referans BRH a ak to mache P2P a, mizajou chak èdtan, ak istorik la.{" "}
            <span lang="fr">Taux du dollar en Haïti aujourd&apos;hui.</span>
          </p>

          {r ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-white p-5 text-[#0b1766] shadow-lg">
                <p className="text-sm font-semibold text-[#4a5590]">To referans BRH · 1 dola ameriken</p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="text-5xl font-extrabold tabular-nums tracking-tight">{formatRate(r.brh)}</span>
                  <span className="text-xl font-bold text-[#4a5590]">goud</span>
                </p>
                <p className="mt-2 text-sm font-semibold text-[#4a5590]">
                  {change === null
                    ? formatDay(r.brhDate)
                    : Math.abs(change) < 0.005
                      ? "= Menm to ak ayè"
                      : `${change > 0 ? "▲ +" : "▼ −"}${formatRate(Math.abs(change))} G depi ayè`}
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
                <p className="text-sm font-semibold text-white/80">Mache P2P · pri pou achte 1 dola</p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="text-5xl font-extrabold tabular-nums tracking-tight">
                    {r.p2p !== null ? formatRate(r.p2p) : "—"}
                  </span>
                  <span className="text-xl font-bold text-white/80">goud</span>
                </p>
                {r.spread !== null && (
                  <p className="mt-2 text-sm font-semibold text-white/80">
                    {r.spread >= 0 ? "+" : "−"}
                    {formatRate(Math.abs(r.spread))} % pase to BRH la
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-8 rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
              Done yo pa disponib kounye a. Eseye ankò nan kèk minit.
            </p>
          )}

          {r && (
            <p className="mt-4 text-sm text-white/70">
              Dat BRH : {formatDay(r.brhDate)} · Dènye relve : {formatKonbitDate(r.updatedAt)} (lè Ayiti)
            </p>
          )}
        </div>
      </section>

      {banks && <BankRates b={banks} />}

      {r && (
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Istorik to dola a</h2>
          <p className="mt-1 text-stone-600">Goud pou 1 dola ameriken, yon pwen pa jou.</p>
          <div className="mt-5 rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm sm:p-6">
            <RateChart days={r.days} />
          </div>

          <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">To BRH chak jou</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-surface shadow-sm">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">To referans BRH ak to mache P2P pou 14 dènye jou yo</caption>
              <thead className="border-b border-stone-200 text-stone-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Dat</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">BRH</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Chanjman</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">P2P</th>
                </tr>
              </thead>
              <tbody>
                {recentDays(r.days).map((d) => (
                  <tr key={d.date} className="border-b border-stone-100 last:border-0">
                    <th scope="row" className="whitespace-nowrap px-4 py-2.5 font-medium text-stone-800">
                      <span className="sm:hidden">{formatShortDay(d.date)}</span>
                      <span className="hidden sm:inline">{formatDay(d.date)}</span>
                    </th>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-stone-900">
                      {formatRate(d.brh!)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Change value={d.change} />
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-stone-700">
                      {d.p2p !== null ? formatRate(d.p2p) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-4xl px-4 pb-4 sm:px-6">
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-blue-50 p-6 sm:flex-row sm:items-center">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-stone-900">Resevwa to a chak maten</h2>
            <p className="mt-1 text-stone-600">
              Aplikasyon {SITE_NAME} la voye to mache P2P a ak to BRH a sou telefòn ou chak jou, gratis.
            </p>
          </div>
          <AppButton campaign="to-dola" />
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
          Sous : Bank Repiblik Dayiti (to referans), Binance P2P (to mache), atravè{" "}
          <a href="https://haitiscope.com" className="text-brand hover:underline">
            HaitiScope
          </a>
          . Chif yo la pou enfòmasyon sèlman, se pa yon konsèy finansye.
        </p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/konbit" className="text-brand hover:underline">
            Konbit an Ayiti →
          </Link>
          <Link href="/kat" className="text-brand hover:underline">
            Kat konfli a →
          </Link>
        </p>
      </section>
    </>
  );
}
