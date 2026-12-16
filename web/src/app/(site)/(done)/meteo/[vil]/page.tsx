import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppButton } from "@/components/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import ModelNote from "@/components/weather/ModelNote";
import { Vigilance } from "@/components/weather/Uhm";
import { SITE_URL } from "@/lib/site";
import {
  CITIES,
  conditionIcon,
  conditionLabel,
  conditionLabelFr,
  findCity,
  formatHour,
  formatRain,
  formatTemp,
  formatWeatherDay,
  getCityWeather,
  getUhmBulletin,
  shortWeekday,
  type CityWeather,
} from "@/lib/weather";

// Une page par ville : « météo Cap-Haïtien », « météo Port-de-Paix demain »
// font partie des recherches en hausse. Prévision de modèle (Visual Crossing),
// avec la vigilance officielle de l'UHM au-dessus.

export function generateStaticParams() {
  return CITIES.map((c) => ({ vil: c.slug }));
}

function describe(w: CityWeather | null, name: string, ht: string): string {
  const d = w?.days[1];
  const tail = d
    ? ` Demen : ${formatTemp(d.tempMinC)} a ${formatTemp(d.tempMaxC)}, ${conditionLabel(d.condition).toLowerCase()}${
        d.precipProbability >= 10 ? `, ${formatRain(d.precipProbability)} risk lapli` : ""
      }.`
    : "";
  return `Meteo ${ht} jodi a ak demen, lè pa lè ak 8 jou.${tail} Météo ${name} demain.`;
}

export async function generateMetadata({ params }: PageProps<"/meteo/[vil]">): Promise<Metadata> {
  const city = findCity((await params).vil);
  if (!city) return { title: "Vil pa jwenn", robots: { index: false } };
  const w = await getCityWeather(city.slug);
  const path = `/meteo/${city.slug}`;
  return {
    title: `Météo ${city.name} demain (Haïti) | Meteo ${city.ht}`,
    description: describe(w, city.name, city.ht),
    alternates: { canonical: path },
    keywords: [`météo ${city.name}`, `météo ${city.name} demain`, `meteo ${city.ht}`, `météo ${city.name} Haïti`],
    openGraph: { title: `Meteo ${city.ht} jodi a ak demen`, description: describe(w, city.name, city.ht), url: path, type: "website" },
  };
}

export default async function CityWeatherPage({ params }: PageProps<"/meteo/[vil]">) {
  const city = findCity((await params).vil);
  if (!city) notFound();
  const [w, uhm] = await Promise.all([getCityWeather(city.slug), getUhmBulletin()]);
  const today = w?.today ?? "";
  const todayDay = w?.days.find((d) => d.date === today);
  const path = `/meteo/${city.slug}`;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${SITE_URL}${path}`,
              url: `${SITE_URL}${path}`,
              name: `Meteo ${city.ht} jodi a ak demen`,
              description: describe(w, city.name, city.ht),
              inLanguage: ["ht", "fr"],
              isPartOf: { "@id": `${SITE_URL}/#website` },
              about: { "@type": "City", name: city.name, containedInPlace: { "@type": "Country", name: "Haïti" } },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Meteo Ayiti", item: `${SITE_URL}/meteo` },
                { "@type": "ListItem", position: 2, name: city.ht, item: `${SITE_URL}${path}` },
              ],
            },
          ],
        }}
      />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-14">
          <p className="text-sm font-bold uppercase tracking-wider text-white/70">
            <Link href="/meteo" className="hover:text-white">
              Meteo Ayiti
            </Link>{" "}
            · Depatman {city.department}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Meteo {city.ht}
            {city.ht !== city.name && <span className="text-white/70"> ({city.name})</span>}
          </h1>

          {w ? (
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
              <p className="flex items-center gap-3">
                <span className="text-6xl" aria-hidden>
                  {conditionIcon(w.now.condition, w.now.isDay)}
                </span>
                <span className="text-6xl font-extrabold tabular-nums tracking-tight">{formatTemp(w.now.tempC)}</span>
              </p>
              <div className="text-white/85">
                <p className="text-lg font-bold text-white">
                  {conditionLabel(w.now.condition)} <span className="font-normal text-white/70" lang="fr">· {conditionLabelFr(w.now.condition)}</span>
                </p>
                {w.now.feelsLikeC !== null && <p>Ou santi {formatTemp(w.now.feelsLikeC)}</p>}
                <p>
                  Van {Math.round(w.now.windKph)} km/h · Imidite {Math.round(w.now.humidity)} %
                </p>
                {todayDay && (
                  <p>
                    Jodi a {formatTemp(todayDay.tempMinC)} – {formatTemp(todayDay.tempMaxC)} · Solèy {todayDay.sunrise} – {todayDay.sunset}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-6 rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
              Previzyon pou {city.ht} pa disponib kounye a. Eseye ankò nan kèk minit.
            </p>
          )}

          <div className="mt-8 text-stone-900">
            <Vigilance uhm={uhm} />
          </div>
        </div>
      </section>

      {w && (
        <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Pwochen 24 èdtan yo</h2>
          <ol className="mt-5 flex gap-2 overflow-x-auto pb-2">
            {w.hours.slice(0, 24).map((h) => (
              <li key={h.time} className="w-16 shrink-0 rounded-xl border border-stone-200 bg-surface py-3 text-center">
                <p className="text-xs font-semibold text-stone-500">{formatHour(h.time)}</p>
                <p className="mt-1 text-2xl" aria-label={conditionLabel(h.condition)}>
                  {conditionIcon(h.condition, h.isDay)}
                </p>
                <p className="mt-1 font-bold tabular-nums text-stone-900">{formatTemp(h.tempC)}</p>
                <p className="text-xs tabular-nums text-stone-500">{h.precipProbability >= 10 ? `💧${Math.round(h.precipProbability)}%` : " "}</p>
              </li>
            ))}
          </ol>

          <h2 className="mt-12 text-2xl font-extrabold tracking-tight text-stone-900">{w.days.length} jou k ap vini yo</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-stone-200 bg-surface shadow-sm">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Previzyon jou pa jou pou {city.name}</caption>
              <thead className="border-b border-stone-200 text-stone-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Jou</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Tan</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Min / Max</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Lapli</th>
                  <th scope="col" className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Van</th>
                </tr>
              </thead>
              <tbody>
                {w.days.map((d) => (
                  <tr key={d.date} className="border-b border-stone-100 last:border-0">
                    <th scope="row" className="whitespace-nowrap px-4 py-2.5 font-medium text-stone-800">
                      <span className="sm:hidden">{d.date === today ? "Jodi a" : shortWeekday(d.date)}</span>
                      <span className="hidden sm:inline">{formatWeatherDay(d.date, today)}</span>
                    </th>
                    <td className="whitespace-nowrap px-4 py-2.5 text-stone-700">
                      <span aria-hidden>{conditionIcon(d.condition)}</span> {conditionLabel(d.condition)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                      <span className="text-stone-500">{formatTemp(d.tempMinC)}</span> /{" "}
                      <strong className="text-stone-900">{formatTemp(d.tempMaxC)}</strong>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-stone-700">{formatRain(d.precipProbability)}</td>
                    <td className="hidden px-4 py-2.5 text-right tabular-nums text-stone-700 sm:table-cell">
                      {Math.round(d.windKph)} km/h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ModelNote fetchedAt={w.fetchedAt} className="mt-4" />
          <p className="mt-2 text-sm text-stone-500">
            Bilten ofisyèl pou tout peyi a :{" "}
            <Link href="/meteo" className="font-semibold text-brand hover:underline">
              bilten UHM jodi a →
            </Link>
          </p>
        </section>
      )}

      <section className="mx-auto max-w-4xl px-4 pb-4 sm:px-6">
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-blue-50 p-6 sm:flex-row sm:items-center">
          <p className="flex-1 text-stone-700">Konbit 509 : meteo, to dola a ak sa k ap pase nan zòn ou, sou telefòn ou.</p>
          <AppButton campaign={`meteo-${city.slug}`} />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h2 className="text-lg font-bold text-stone-900">Lòt vil</h2>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          {CITIES.filter((c) => c.slug !== city.slug).map((c) => (
            <Link key={c.slug} href={`/meteo/${c.slug}`} className="text-brand hover:underline">
              {c.ht}
            </Link>
          ))}
        </p>
      </section>
    </>
  );
}
