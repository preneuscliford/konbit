import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { MonthRemit } from "@/lib/remit-format";
import { SUPABASE_URL } from "@/lib/storage";

export * from "@/lib/remit-format";

// Page /transfe : transferts de la diaspora, d'après le classeur
// « Transferts sans contrepartie » de la BRH (maisons de transfert, en
// dollars). Collecté et contrôlé chaque jour sur la VPS haiti-data, copié
// dans public.data_series (jeu « remit »). La BRH publie chaque mois.

const supabase = createClient(SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const COUNTRY_NAMES: Record<string, string> = {
  usa: "Etazini",
  canada: "Kanada",
  france: "Lafrans",
  chili: "Chili",
  "rep-dominicaine": "Repiblik Dominikèn",
  bresil: "Brezil",
  "autres-europe": "Lòt peyi an Ewòp",
  uruguay: "Irigwe",
  "autres-antilles": "Lòt peyi nan Karayib la",
  "turks-caicos": "Zile Turks ak Caicos",
  bahamas: "Bahamas",
  "amerique-centrale": "Amerik Santral",
  "autres-amerique-sud": "Lòt peyi Amerik di Sid",
  asie: "Azi",
  afrique: "Afrik",
  martinique: "Matinik",
  "saint-martin": "Sen Maten",
};

export interface CountryShare {
  slug: string;
  name: string;
  amount: number;
  /** Part du total, en %. */
  share: number;
}

export interface FiscalYear {
  /** « 2025-2026 » (octobre 2025 → septembre 2026) */
  label: string;
  received: number;
  /** Variation par rapport à l'exercice précédent, en %. */
  change: number | null;
  count: number | null;
}

export interface RemitPage {
  /** Dernier mois publié, « 2026-10 ». */
  period: string;
  received: number;
  count: number | null;
  average: number | null;
  /** Même mois un an plus tôt. */
  receivedYearAgo: number | null;
  sent: number | null;
  /** Douze derniers mois. */
  last12: { received: number; sent: number; count: number | null; from: string };
  previous12: number | null;
  months: MonthRemit[];
  years: FiscalYear[];
  /** Pays d'origine des transferts reçus, sur les 12 derniers mois. */
  origins: CountryShare[];
  /** Pays de destination des transferts expédiés, sur les 12 derniers mois. */
  destinations: CountryShare[];
  updatedAt: string;
}

interface Row {
  series: string;
  period: string;
  value: number;
  updated_at: string;
}

const month = (date: string) => date.slice(0, 7);

function shift(period: string, months: number): string {
  const [y, m] = period.split("-").map(Number);
  const t = y * 12 + (m - 1) + months;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

function shares(rows: Row[], prefix: string): CountryShare[] {
  const sums = new Map<string, number>();
  for (const r of rows) {
    if (!r.series.startsWith(prefix)) continue;
    const slug = r.series.slice(prefix.length);
    sums.set(slug, (sums.get(slug) ?? 0) + Number(r.value));
  }
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  return [...sums.entries()]
    .filter(([, v]) => v > 0)
    .map(([slug, amount]) => ({ slug, name: COUNTRY_NAMES[slug] ?? slug, amount, share: (amount / total) * 100 }))
    .sort((a, b) => b.amount - a.amount);
}

export async function getRemitPage(): Promise<RemitPage> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 7 * 86400 });
  cacheTag("remit");

  const main = await supabase
    .from("data_series")
    .select("series, period, value, updated_at")
    .in("series", ["remit.in.total", "remit.in.count", "remit.out.total"])
    .order("period")
    .limit(1000);
  if (main.error) throw main.error;
  const rows = main.data as Row[];

  const byMonth = new Map<string, MonthRemit>();
  const counts = new Map<string, number>();
  for (const r of rows) {
    const p = month(r.period);
    const v = Number(r.value);
    if (r.series === "remit.in.count") {
      counts.set(p, v);
      continue;
    }
    let m = byMonth.get(p);
    if (!m) byMonth.set(p, (m = { period: p, received: null, sent: null }));
    if (r.series === "remit.in.total") m.received = v;
    else m.sent = v;
  }
  const months = [...byMonth.values()].sort((a, b) => a.period.localeCompare(b.period));
  const latest = [...months].reverse().find((m) => m.received !== null);
  if (!latest) throw new Error("Pas de données de transferts");
  const period = latest.period;
  const from = shift(period, -11);

  const countries = await supabase
    .from("data_series")
    .select("series, period, value, updated_at")
    .eq("dataset", "remit")
    .like("series", "remit.%.country.%")
    .gte("period", `${from}-01`)
    .limit(1000);
  if (countries.error) throw countries.error;
  const crow = countries.data as Row[];

  const sumBetween = (a: string, b: string, key: "received" | "sent") =>
    months.filter((m) => m.period >= a && m.period <= b).reduce((s, m) => s + (m[key] ?? 0), 0);
  const monthsIn = (a: string, b: string) => months.filter((m) => m.period >= a && m.period <= b && m.received !== null).length;
  const countBetween = (a: string, b: string) => {
    let s = 0;
    for (let p = a; p <= b; p = shift(p, 1)) {
      const c = counts.get(p);
      if (c === undefined) return null;
      s += c;
    }
    return s;
  };

  // Exercices fiscaux complets (octobre → septembre).
  const years: FiscalYear[] = [];
  const first = months[0].period;
  for (let y = Number(first.slice(0, 4)) + (Number(first.slice(5)) > 10 ? 1 : 0); ; y++) {
    const a = `${y}-10`;
    const b = `${y + 1}-09`;
    if (b > period) break;
    if (monthsIn(a, b) < 12) continue;
    const received = sumBetween(a, b, "received");
    const prev = years.at(-1);
    years.push({
      label: `${y}-${y + 1}`,
      received,
      change: prev ? (received / prev.received - 1) * 100 : null,
      count: countBetween(a, b),
    });
  }

  const prevFrom = shift(from, -12);
  const count = counts.get(period) ?? null;
  return {
    period,
    received: latest.received!,
    count,
    average: count ? latest.received! / count : null,
    receivedYearAgo: byMonth.get(shift(period, -12))?.received ?? null,
    sent: latest.sent,
    last12: {
      received: sumBetween(from, period, "received"),
      sent: sumBetween(from, period, "sent"),
      count: countBetween(from, period),
      from,
    },
    previous12: monthsIn(prevFrom, shift(from, -1)) === 12 ? sumBetween(prevFrom, shift(from, -1), "received") : null,
    months,
    years: years.reverse(),
    origins: shares(crow, "remit.in.country."),
    destinations: shares(crow, "remit.out.country."),
    updatedAt: rows.reduce((a, r) => (r.updated_at > a ? r.updated_at : a), ""),
  };
}
