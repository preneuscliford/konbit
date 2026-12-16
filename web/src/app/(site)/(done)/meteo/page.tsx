import type { Metadata } from "next";
import Link from "next/link";
import { AppButton } from "@/components/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import { UhmBulletinBlock, Vigilance } from "@/components/weather/Uhm";
import ModelNote from "@/components/weather/ModelNote";
import { SITE_NAME } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import {
  addDays,
  conditionIcon,
  conditionLabel,
  formatRain,
  formatTemp,
  getAllWeather,
  getUhmBulletin,
  type CityWeather,
} from "@/lib/weather";

// « Meteo Ayiti » : vigilance et bulletin officiels de l'UHM, puis la
// prévision de modèle pour 11 villes (aujourd'hui et demain). « météo » est la
// recherche la plus fréquente en Haïti sur Google, surtout « météo demain ».

const PATH = "/meteo";

const FAQ = [
  {
    q: "Ki tan l ap fè demen an Ayiti ?",
    a: "Paj sa a bay previzyon demen pou 11 vil (tanperati maksimòm ak minimòm, risk lapli), ak bilten ofisyèl Inite Idwometeyowolojik Ayiti (UHM) a pou tout peyi a. Klike sou yon vil pou wè lè pa lè ak 8 jou.",
  },
  {
    q: "Quel temps fera-t-il demain en Haïti ?",
    a: "Cette page donne la prévision de demain pour 11 villes d'Haïti (températures, risque de pluie) et le bulletin officiel de l'Unité hydrométéorologique d'Haïti (UHM) pour tout le pays. Les prévisions par ville viennent d'un modèle météo (Visual Crossing), pas de l'UHM.",
  },
  {
    q: "Ki diferans ant bilten UHM lan ak previzyon pa vil yo ?",
    a: "UHM se sèvis meteyo ofisyèl Ayiti : li pibliye vijilans lan ak yon bilten pou tout peyi a chak jou. Li pa bay previzyon pou chak vil. Previzyon pa vil yo soti nan yon modèl òdinatè (Visual Crossing) ki mizajou chak 30 minit. Lè gen move tan, se konsèy UHM ak Pwoteksyon Sivil yo pou w swiv.",
  },
  {
    q: "Èske gen siklòn kounye a ?",
    a: "Gade koulè vijilans UHM lan anlè paj la : vèt vle di pa gen menas. Si l jòn, oranj oswa wouj, swiv konsèy UHM ak Pwoteksyon Sivil yo. Sezon siklòn nan Atlantik la kouri depi 1ye jen rive 30 novanm.",
  },
];

function describe(all: CityWeather[]): string {
  const pap = all.find((w) => w.city.slug === "port-au-prince");
  const d = pap?.days[1];
  const tail = d
    ? ` Demen Pòtoprens : ${formatTemp(d.tempMinC)} a ${formatTemp(d.tempMaxC)}, ${conditionLabel(d.condition).toLowerCase()}.`
    : "";
  return `Meteo Ayiti jodi a ak demen : vijilans ak bilten UHM, previzyon pou 11 vil (Okap, Okay, Gonayiv, Pòdepè…).${tail} Météo Haïti demain.`;
}

export async function generateMetadata(): Promise<Metadata> {
  const all = await getAllWeather();
  return {
    title: "Météo Haïti demain : 11 villes et bulletin UHM | Meteo Ayiti",
    description: describe(all),
    alternates: { canonical: PATH },
    keywords: ["météo Haïti", "météo demain", "météo demain Haïti", "meteo Ayiti", "tan an jodi a", "météo Cap-Haïtien", "météo Port-au-Prince", "UHM"],
    openGraph: { title: "Meteo Ayiti jodi a ak demen", description: describe(all), url: PATH, type: "website" },
  };
}

function jsonLd(all: CityWeather[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}${PATH}`,
        url: `${SITE_URL}${PATH}`,
        name: "Meteo Ayiti jodi a ak demen",
        description: describe(all),
        inLanguage: ["ht", "fr"],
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

function CityCard({ w, tomorrow }: { w: CityWeather; tomorrow: string }) {
  const d = w.days.find((x) => x.date === tomorrow);
  return (
    <Link
      href={`/meteo/${w.city.slug}`}
      className="group rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm transition hover:border-brand/40 hover:shadow-md"
    >
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-bold text-stone-900 group-hover:text-brand">{w.city.ht}</span>
        <span className="truncate text-xs text-stone-500">{w.city.name !== w.city.ht ? w.city.name : w.city.department}</span>
      </p>
      <p className="mt-2 flex items-center gap-2">
        <span className="text-3xl" aria-hidden>
          {conditionIcon(w.now.condition, w.now.isDay)}
        </span>
        <span className="text-3xl font-extrabold tabular-nums text-stone-900">{formatTemp(w.now.tempC)}</span>
        <span className="text-sm text-stone-500">kounye a</span>
      </p>
      {d && (
        <p className="mt-3 border-t border-stone-100 pt-3 text-sm text-stone-700">
          <span className="font-semibold">Demen</span> {conditionIcon(d.condition)}{" "}
          <span className="tabular-nums">
            {formatTemp(d.tempMinC)} – <strong>{formatTemp(d.tempMaxC)}</strong>
          </span>
          {d.precipProbability >= 10 && <span className="text-stone-500"> · 💧 {formatRain(d.precipProbability)}</span>}
        </p>
      )}
    </Link>
  );
}

export default async function MeteoPage() {
  const [all, uhm] = await Promise.all([getAllWeather(), getUhmBulletin()]);
  const tomorrow = all.length ? addDays(all[0].today, 1) : "";
  const latest = all.map((w) => w.fetchedAt).sort().at(-1);

  return (
    <>
      <JsonLd data={jsonLd(all)} />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
          <p className="text-sm font-bold uppercase tracking-wider text-white/70">Meteo</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Meteo Ayiti jodi a ak demen</h1>
          <p className="mt-3 max-w-2xl text-white/80">
            Vijilans ak bilten ofisyèl UHM, ak previzyon pou 11 vil.{" "}
            <span lang="fr">Météo Haïti demain, ville par ville.</span>
          </p>
          <div className="mt-8 text-stone-900">
            <Vigilance uhm={uhm} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Demen nan 11 vil</h2>
        {all.length ? (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {all.map((w) => (
                <CityCard key={w.city.slug} w={w} tomorrow={tomorrow} />
              ))}
            </div>
            <ModelNote fetchedAt={latest} className="mt-4" />
          </>
        ) : (
          <p className="mt-4 rounded-2xl border border-stone-200 bg-surface p-5 text-stone-600">
            Previzyon pa vil yo pa disponib kounye a. Eseye ankò nan kèk minit.
          </p>
        )}

        <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">Bilten UHM jodi a</h2>
        <p className="mt-1 text-stone-600">Previzyon ofisyèl pou tout peyi a, jan UHM pibliye l.</p>
        <div className="mt-5">
          <UhmBulletinBlock uhm={uhm} />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 pb-4 sm:px-6">
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-blue-50 p-6 sm:flex-row sm:items-center">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-stone-900">Meteo ak to dola a chak maten</h2>
            <p className="mt-1 text-stone-600">
              Aplikasyon {SITE_NAME} la mete enfòmasyon itil yo sou telefòn ou, gratis.
            </p>
          </div>
          <AppButton campaign="meteo" />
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
          Sous : Inite Idwometeyowolojik Ayiti (UHM, vijilans ak bilten), Visual Crossing (previzyon modèl pa vil) atravè
          HaitiScope. Lè gen move tan, swiv konsèy UHM ak Pwoteksyon Sivil yo.
        </p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/to-dola" className="text-brand hover:underline">
            To dola jodi a →
          </Link>
          <Link href="/done" className="text-brand hover:underline">
            Done Ayiti →
          </Link>
        </p>
      </section>
    </>
  );
}
