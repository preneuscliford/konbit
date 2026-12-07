import { cacheLife, cacheTag } from "next/cache";
import { HAITI_TZ } from "@/lib/konbit-time";
import type { DayRate } from "@/lib/rates-format";

export { formatDay, formatRate, formatShortDay, type DayRate } from "@/lib/rates-format";

// Page /to-dola : taux du dollar en Haïti, lus chez HaitiScope (même source
// que l'app). Le taux de référence BRH est publié une fois par jour (même le
// week-end, avec le même chiffre du samedi au lundi) ; le marché P2P
// (Binance) est relevé toutes les heures.

const API = "https://api.haitiscope.com/api/v1";


export interface RatePage {
  brh: number;
  /** Date affichée par la BRH pour ce taux. */
  brhDate: string;
  /** Publication BRH précédente (pour la variation). */
  brhPrevious: number | null;
  p2p: number | null;
  /** Écart du marché P2P par rapport au taux BRH, en %. */
  spread: number | null;
  /** Dernier relevé (ISO). */
  updatedAt: string;
  /** Un point par jour, du plus ancien au plus récent. */
  days: DayRate[];
}

interface LatestResponse {
  officialRate: string | null;
  officialPublishedDate?: string | null;
  officialFetchedAt: string | null;
  marketAskBest: string | null;
  marketFetchedAt: string | null;
  updatedAt: string;
}

interface HistoryResponse {
  official: { rate: string; fetchedAt: string; publishedDate?: string | null }[];
  market?: { askBest: string; fetchedAt: string }[];
}

const DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: HAITI_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const haitiDay = (iso: string) => DAY.format(new Date(iso));

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HaitiScope ${res.status} : ${url}`);
  return (await res.json()) as T;
}

// Historique horaire → un point par jour (dernière valeur du jour).
export function toDays(history: HistoryResponse): DayRate[] {
  const byDay = new Map<string, DayRate>();
  const day = (date: string) => {
    let d = byDay.get(date);
    if (!d) byDay.set(date, (d = { date, brh: null, p2p: null }));
    return d;
  };
  // Les points arrivent du plus ancien au plus récent : le dernier l'emporte.
  for (const p of history.official) {
    const value = Number(p.rate);
    if (!Number.isFinite(value)) continue;
    day(p.publishedDate || haitiDay(p.fetchedAt)).brh = value;
  }
  for (const p of history.market ?? []) {
    const value = Number(p.askBest);
    if (!Number.isFinite(value)) continue;
    day(haitiDay(p.fetchedAt)).p2p = value;
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export async function getRatePage(): Promise<RatePage> {
  "use cache";
  // P2P relevé chaque heure, BRH une fois par jour : 30 minutes suffisent.
  cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  cacheTag("rates");

  const [latest, history] = await Promise.all([
    getJson<LatestResponse>(`${API}/rates/latest?pair=USD-HTG`),
    getJson<HistoryResponse>(`${API}/rates/history?pair=USD-HTG&range=1y`),
  ]);
  const brh = Number(latest.officialRate);
  if (!latest.officialRate || !Number.isFinite(brh)) throw new Error("Taux BRH absent");

  const days = toDays(history);
  const brhDate =
    latest.officialPublishedDate || (latest.officialFetchedAt ? haitiDay(latest.officialFetchedAt) : days.at(-1)!.date);
  const previous = [...days].reverse().find((d) => d.date < brhDate && d.brh !== null);
  const p2p = latest.marketAskBest ? Number(latest.marketAskBest) : null;

  return {
    brh,
    brhDate,
    brhPrevious: previous?.brh ?? null,
    p2p,
    spread: p2p !== null ? ((p2p - brh) / brh) * 100 : null,
    updatedAt: latest.updatedAt,
    days,
  };
}
