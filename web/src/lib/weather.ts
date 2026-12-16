import { cacheLife, cacheTag } from "next/cache";
import { HAITI_TZ } from "@/lib/konbit-time";
import type { DayPoint, HourPoint, WeatherCondition } from "@/lib/weather-format";

export * from "@/lib/weather-format";

// Page /meteo : deux sources, jamais mélangées.
// 1. UHM (Unité hydrométéorologique d'Haïti, meteo-haiti.gouv.ht) : vigilance
//    et bulletin national du jour, officiels, repris mot pour mot.
// 2. Prévision de modèle par ville (Visual Crossing), lue chez HaitiScope qui
//    la relève toutes les 30 minutes. Ce n'est pas une prévision officielle :
//    la page l'écrit (« Previzyon modèl »). La licence gratuite de Visual
//    Crossing autorise l'usage public à condition de le citer. On ne l'appelle
//    jamais directement : HaitiScope a déjà le quota pour ces 11 villes.

const API = "https://api.haitiscope.com/api/v1";
const UHM_URL = "https://www.meteo-haiti.gouv.ht/";

export interface City {
  slug: string;
  name: string;
  /** Nom en kreyòl, quand il diffère (« Okap »). */
  ht: string;
  department: string;
}

// Les 11 villes relevées par HaitiScope (une par département, plus
// Pétion-Ville et Petit-Goâve).
export const CITIES: City[] = [
  { slug: "port-au-prince", name: "Port-au-Prince", ht: "Pòtoprens", department: "Lwès" },
  { slug: "cap-haitien", name: "Cap-Haïtien", ht: "Okap", department: "Nò" },
  { slug: "gonaives", name: "Gonaïves", ht: "Gonayiv", department: "Latibonit" },
  { slug: "les-cayes", name: "Les Cayes", ht: "Okay", department: "Sid" },
  { slug: "jacmel", name: "Jacmel", ht: "Jakmèl", department: "Sidès" },
  { slug: "jeremie", name: "Jérémie", ht: "Jeremi", department: "Grandans" },
  { slug: "hinche", name: "Hinche", ht: "Ench", department: "Sant" },
  { slug: "port-de-paix", name: "Port-de-Paix", ht: "Pòdepè", department: "Nòdwès" },
  { slug: "fort-liberte", name: "Fort-Liberté", ht: "Fòlibète", department: "Nòdès" },
  { slug: "petit-goave", name: "Petit-Goâve", ht: "Ti Goyav", department: "Lwès" },
  { slug: "petion-ville", name: "Pétion-Ville", ht: "Petyonvil", department: "Lwès" },
];

export const findCity = (slug: string) => CITIES.find((c) => c.slug === slug) ?? null;

export interface CityWeather {
  city: City;
  now: { tempC: number; feelsLikeC: number | null; condition: WeatherCondition; isDay: boolean; windKph: number; humidity: number };
  /** Heures à venir (à partir de l'heure en cours), jusqu'à 48. */
  hours: HourPoint[];
  /** À partir d'aujourd'hui (heure d'Haïti). */
  days: DayPoint[];
  fetchedAt: string;
  /** Date du jour en Haïti au moment de la lecture (AAAA-MM-JJ) : les pages
   * ne lisent jamais l'horloge elles-mêmes (rendu mis en cache). */
  today: string;
}

// Au-delà, la ville n'est pas affichée (relevé arrêté) ; entre 3 h et 12 h, la
// page indique l'heure du relevé.
const MAX_AGE_MS = 12 * 3600_000;

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: HAITI_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const HOUR = new Intl.DateTimeFormat("en-GB", { timeZone: HAITI_TZ, hour: "2-digit", hourCycle: "h23" });

export const haitiToday = (now = new Date()) => DAY.format(now);

const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN);
const ok = (v: number, lo: number, hi: number) => Number.isFinite(v) && v >= lo && v <= hi;

interface RawWeather {
  tempC: string | number;
  feelsLikeC?: string | number | null;
  condition: WeatherCondition;
  isDay: boolean;
  humidity: number;
  windKph: string | number;
  hourly?: (Omit<HourPoint, "tempC" | "windKph"> & { tempC: number | string; windKph: number | string })[];
  daily?: (Omit<DayPoint, "tempMinC" | "tempMaxC"> & { tempMinC: number | string; tempMaxC: number | string })[];
  fetchedAt: string;
}

/** Données d'une ville, contrôlées (valeurs plausibles, relevé récent). */
export function parseCityWeather(city: City, raw: RawWeather, now = new Date()): CityWeather | null {
  const fetched = new Date(raw.fetchedAt);
  if (!Number.isFinite(fetched.getTime()) || now.getTime() - fetched.getTime() > MAX_AGE_MS) return null;
  const tempC = num(raw.tempC);
  if (!ok(tempC, 5, 45)) return null;
  const today = haitiToday(now);
  const hourNow = `${today}T${HOUR.format(now).padStart(2, "0")}`;
  const hours = (raw.hourly ?? [])
    .map((h) => ({ ...h, tempC: num(h.tempC), windKph: num(h.windKph), precipProbability: num(h.precipProbability), precipMm: num(h.precipMm) }))
    .filter((h) => h.time.slice(0, 13) >= hourNow && ok(h.tempC, 5, 45) && ok(h.precipProbability, 0, 100));
  const days = (raw.daily ?? [])
    .map((d) => ({ ...d, tempMinC: num(d.tempMinC), tempMaxC: num(d.tempMaxC), precipProbability: num(d.precipProbability), precipMm: num(d.precipMm), windKph: num(d.windKph) }))
    .filter((d) => d.date >= today && ok(d.tempMaxC, 10, 45) && ok(d.tempMinC, 5, d.tempMaxC) && ok(d.precipProbability, 0, 100));
  if (!days.length) return null;
  const feels = num(raw.feelsLikeC);
  return {
    city,
    now: {
      tempC,
      feelsLikeC: ok(feels, 5, 55) ? feels : null,
      condition: raw.condition,
      isDay: raw.isDay,
      windKph: ok(num(raw.windKph), 0, 250) ? num(raw.windKph) : 0,
      humidity: raw.humidity,
    },
    hours,
    days,
    fetchedAt: raw.fetchedAt,
    today,
  };
}

async function fetchCity(city: City): Promise<CityWeather | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  cacheTag("weather");
  try {
    const res = await fetch(`${API}/weather/${city.slug}`, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    return parseCityWeather(city, (await res.json()) as RawWeather);
  } catch {
    return null;
  }
}

export async function getCityWeather(slug: string): Promise<CityWeather | null> {
  const city = findCity(slug);
  return city ? fetchCity(city) : null;
}

export async function getAllWeather(): Promise<CityWeather[]> {
  const all = await Promise.all(CITIES.map(fetchCity));
  return all.filter((w): w is CityWeather => w !== null);
}

// ---------------------------------------------------------------------------
// UHM : vigilance et bulletin national du jour.

export type VigilanceLevel = "vert" | "jaune" | "orange" | "rouge";

export interface UhmSection {
  title: string;
  /** Paragraphes ou puces, dans l'ordre, texte de l'UHM. */
  items: string[];
  bullets: boolean;
}

export interface UhmBulletin {
  /** Texte de vigilance de l'UHM (« Aucune menace en cours »). */
  vigilance: string | null;
  vigilanceHt: string | null;
  level: VigilanceLevel | null;
  /** « Bulletin météo du mercredi 16 décembre 2026 ». */
  title: string | null;
  /** « Valable jusqu'au 18 décembre 2026 ». */
  validity: string | null;
  sections: UhmSection[];
  docUrl: string | null;
}

const decode = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&eacute;/g, "é")
    .replace(/&egrave;/g, "è")
    .replace(/&agrave;/g, "à")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

// Le bulletin est un bloc <pre> mis en page à la main : titres centrés, puces
// « • », paragraphes sur plusieurs lignes. On recolle les lignes et on coupe
// aux titres connus.
const HEADINGS = [/^Prévision pour .+/i, /^Tendance .+/i];

export function parseUhmSections(pre: string): UhmSection[] {
  const sections: UhmSection[] = [];
  let current: { title: string; lines: string[] } = { title: "Situation", lines: [] };
  const flush = () => {
    const text = current.lines.join("\n");
    const bullets = text.includes("•");
    const items = (bullets ? text.split("•").slice(1) : text.split(/\n\s*\n/))
      .map((p) => squash(p).replace(/\s*;$/, ""))
      .filter(Boolean);
    if (items.length) sections.push({ title: current.title, items, bullets });
  };
  for (const line of decode(pre).split(/\r?\n/)) {
    const t = squash(line);
    if (HEADINGS.some((h) => h.test(t))) {
      flush();
      current = { title: t.replace(/\s*:$/, ""), lines: [] };
    } else current.lines.push(line);
  }
  flush();
  return sections;
}

export function parseUhm(html: string): UhmBulletin {
  const vig = html.match(/<p class="text-size">([\s\S]*?)<\/p>/i);
  const [vigilance, vigilanceHt] = vig ? decode(vig[1]).split("\n").map(squash) : [null, null];
  const map = html.match(/CARTE_(VERT|JAUNE|ORANGE|ROUGE)/i);
  const title = html.match(/<h1>([\s\S]*?)<\/h1>/i);
  const validity = html.match(/<h2>([\s\S]*?)<\/h2>/i);
  const pre = html.match(/<h3 class="headline">Situation[\s\S]*?<pre[^>]*>([\s\S]*?)<\/pre>/i);
  const doc = html.match(/href="(\/data\/forecast\/[^"]+\.docx?)"/i);
  return {
    vigilance: vigilance || null,
    vigilanceHt: vigilanceHt || null,
    level: map ? (map[1].toLowerCase() as VigilanceLevel) : null,
    title: title ? squash(decode(title[1])) : null,
    validity: validity ? squash(decode(validity[1])) : null,
    sections: pre ? parseUhmSections(pre[1]) : [],
    docUrl: doc ? new URL(doc[1], UHM_URL).toString() : null,
  };
}

export async function getUhmBulletin(): Promise<UhmBulletin | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 1800, expire: 21600 });
  cacheTag("weather");
  try {
    const res = await fetch(UHM_URL, { headers: { "User-Agent": "Mozilla/5.0 (Konbit 509 ; meteo)" } });
    if (!res.ok) return null;
    const b = parseUhm(await res.text());
    return b.title || b.vigilance ? b : null;
  } catch {
    return null;
  }
}

export const UHM_SITE = UHM_URL;
