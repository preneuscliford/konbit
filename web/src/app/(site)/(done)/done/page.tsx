import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/seo/JsonLd";
import { formatMonth, formatPercent, formatSignedPercent, getInflationPage } from "@/lib/inflation";
import { dollarPowerChange, getPurchasingPage } from "@/lib/purchasing";
import { formatDay, formatRate, getRatePage } from "@/lib/rates";
import { formatDollars, getRemitPage } from "@/lib/remit";
import { addDays, formatTemp, getAllWeather } from "@/lib/weather";
import { EXAM_DATES, formatRange, getExamsPage } from "@/lib/exams";
import { SITE_URL } from "@/lib/site";

// « Done Ayiti » : accueil des pages de données économiques. Un chiffre par
// page, avec sa source et sa date. Décrire, jamais conseiller ni prédire.

const PATH = "/done";

export const metadata: Metadata = {
  title: { absolute: "Données Haïti : météo, dollar, inflation, transferts | Done Ayiti" },
  description:
    "Done Ayiti : meteo 11 vil ak UHM, to dola BRH ak P2P, enflasyon IHSI, transfè dyaspora a, pouvwa acha. Chif ofisyèl, sous ak dat. Données économiques sur Haïti.",
  alternates: { canonical: PATH },
  keywords: ["done Ayiti", "données économiques Haïti", "statistiques Haïti", "Haiti economic data", "BRH", "IHSI"],
  openGraph: { title: "Done Ayiti", url: PATH, type: "website" },
};

async function safe<T>(f: () => Promise<T>): Promise<T | null> {
  try {
    return await f();
  } catch {
    return null;
  }
}

interface Card {
  href: string;
  title: string;
  value: string;
  detail: string;
  source: string;
}

export default async function DonePage() {
  const [weather, exams, rates, inflation, remit, power] = await Promise.all([
    safe(getAllWeather),
    safe(getExamsPage),
    safe(getRatePage),
    safe(getInflationPage),
    safe(getRemitPage),
    safe(getPurchasingPage),
  ]);

  const powerBefore = power?.months.find(
    (m) => m.period === `${Number(power.latest.period.slice(0, 4)) - 1}-${power.latest.period.slice(5)}`,
  );

  const pap = weather?.find((w) => w.city.slug === "port-au-prince");
  const papTomorrow = pap?.days.find((d) => d.date === addDays(pap.today, 1));

  const cards: Card[] = [
    {
      href: "/meteo",
      title: "Meteo",
      value: papTomorrow ? `${formatTemp(papTomorrow.tempMinC)} – ${formatTemp(papTomorrow.tempMaxC)}` : "—",
      detail: papTomorrow ? `Demen Pòtoprens · ${weather!.length} vil ak bilten UHM` : "Vijilans UHM ak previzyon 11 vil",
      source: "UHM, Visual Crossing",
    },
    {
      href: "/to-dola",
      title: "To dola jodi a",
      value: rates ? `${formatRate(rates.brh)} G` : "—",
      detail: rates
        ? `To referans BRH, ${formatDay(rates.brhDate, false)}${rates.p2p !== null ? ` · P2P ${formatRate(rates.p2p)} G` : ""}`
        : "To BRH ak mache P2P",
      source: "BRH, Binance P2P",
    },
    {
      href: "/enflasyon",
      title: "Enflasyon",
      value: inflation ? formatPercent(inflation.yoy) : "—",
      detail: inflation ? `Sou yon ane, ${formatMonth(inflation.period)}` : "Endis pri konsomasyon",
      source: "IHSI",
    },
    {
      href: "/transfe",
      title: "Transfè dyaspora a",
      value: remit ? `${formatDollars(remit.received)} $` : "—",
      detail: remit ? `Resevwa an ${formatMonth(remit.period)} · ${formatDollars(remit.last12.received)} $ sou 12 mwa` : "Lajan ki rantre chak mwa",
      source: "BRH",
    },
    {
      href: "/pouvwa-acha",
      title: "Pouvwa acha",
      value: power && powerBefore ? formatSignedPercent(dollarPowerChange(powerBefore, power.latest)) : "—",
      detail:
        power && powerBefore
          ? `Sa 100 dola achte, ${formatMonth(power.latest.period)} konpare ak ${formatMonth(powerBefore.period)}`
          : "Dola ak goud konpare ak pri yo",
      source: "BRH, IHSI",
    },
  ];
  const nextExam = exams && EXAM_DATES.find((x) => x.kind === "exam" && exams.today <= x.end);
  cards.push({
    href: "/egzamen",
    title: "Egzamen leta",
    value: nextExam ? formatRange(nextExam.start, nextExam.end) : "—",
    detail: nextExam ? nextExam.title : "Kalandriye MENFP ak rezilta BUNEXE",
    source: "MENFP, BUNEXE",
  });

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          "@id": `${SITE_URL}${PATH}`,
          url: `${SITE_URL}${PATH}`,
          name: "Done Ayiti",
          inLanguage: ["ht", "fr"],
          hasPart: cards.map((c) => ({ "@type": "WebPage", url: `${SITE_URL}${c.href}`, name: c.title })),
          isPartOf: { "@id": `${SITE_URL}/#website` },
        }}
      />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-14">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Done Ayiti</h1>
          <p className="mt-3 max-w-2xl text-white/80">
            Chif ofisyèl sou Ayiti, mete ajou chak jou : meteo, to dola a, enflasyon, transfè dyaspora a ak pouvwa acha. Chak chif
            gen sous li ak dat li.{" "}
            <span lang="fr">Données économiques sur Haïti.</span>
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <ul className="grid gap-4 sm:grid-cols-2">
          {cards.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                className="group block h-full rounded-2xl border border-stone-200 bg-surface p-5 shadow-sm transition hover:border-brand/40 hover:shadow-md"
              >
                <p className="text-sm font-bold text-stone-500">{c.title}</p>
                <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight text-stone-900">{c.value}</p>
                <p className="mt-2 text-sm text-stone-600">{c.detail}</p>
                <p className="mt-4 flex items-center justify-between text-xs text-stone-400">
                  <span>Sous : {c.source}</span>
                  <span className="font-semibold text-brand group-hover:underline">Wè plis →</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm leading-relaxed text-stone-500">
          Konbit 509 li chif Bank Repiblik Dayiti (BRH) ak Enstiti Ayisyen Estatistik ak Enfòmatik (IHSI) chak jou, li verifye
          yo, epi li montre yo tèl jan yo ye. Chif yo la pou enfòmasyon sèlman : se pa yon konsèy finansye ni yon prediksyon.
        </p>
      </section>
    </>
  );
}
