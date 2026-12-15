import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { MonthInflation } from "@/lib/inflation-format";
import { SUPABASE_URL } from "@/lib/storage";

export * from "@/lib/inflation-format";

// Page /enflasyon : indice des prix à la consommation (IPC) de l'IHSI.
// Les chiffres sont collectés et contrôlés chaque jour sur la VPS haiti-data,
// puis copiés dans la table public.ipc_series (valeurs publiables seulement).
// L'IHSI publie une fois par mois, avec environ un mois de retard.

const supabase = createClient(SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const REGIONS = [
  { slug: "aire-metropolitaine", name: "Zòn metwopoliten Pòtoprens", detail: "Pòtoprens, Dèlma, Petyonvil, Kafou, Tabarre, Site Solèy, Kwadebouke" },
  { slug: "reste-ouest", name: "Rès Lwès", detail: "Sidès ak rès depatman Lwès la" },
  { slug: "nord", name: "Nò", detail: "Nò, Nòdès, Nòdwès" },
  { slug: "sud", name: "Sid", detail: "Sid, Grandans, Nip" },
  { slug: "transversale", name: "Transvèsal", detail: "Sant, Atibonit" },
] as const;

export interface RegionInflation {
  slug: string;
  name: string;
  detail: string;
  index: number | null;
  mom: number | null;
  yoy: number | null;
}

export interface PurchaseExample {
  /** Mois de départ, « 2025-10 ». */
  from: string;
  /** Ce que coûte aujourd'hui ce qui coûtait 1 000 gourdes ce mois-là. */
  cost: number;
}

export interface InflationPage {
  /** Dernier mois publié, « 2026-10 ». */
  period: string;
  /** Glissement annuel de l'ensemble (en %). */
  yoy: number;
  yoyPrevious: number | null;
  yoyYearAgo: number | null;
  /** Indice général (base 100 en 2017-2018) et variation sur un mois. */
  index: number | null;
  mom: number | null;
  /** Un point par mois, du plus ancien au plus récent. */
  months: MonthInflation[];
  regionPeriod: string | null;
  regions: RegionInflation[];
  purchase: PurchaseExample[];
  updatedAt: string;
}

interface Row {
  series: string;
  period: string; // « 2026-10-01 »
  value: number;
  updated_at: string;
}

const month = (date: string) => date.slice(0, 7);

function shift(period: string, months: number): string {
  const [y, m] = period.split("-").map(Number);
  const t = y * 12 + (m - 1) + months;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export async function getInflationPage(): Promise<InflationPage> {
  "use cache";
  // L'IHSI publie une fois par mois ; la VPS met à jour chaque jour.
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 7 * 86400 });
  cacheTag("inflation");

  const [main, regional] = await Promise.all([
    supabase
      .from("ipc_series")
      .select("series, period, value, updated_at")
      .in("series", ["ipc.yoy.global", "ipc.yoy.local", "ipc.yoy.imported", "ipc.index.global"])
      .order("period")
      .limit(1000),
    supabase
      .from("ipc_series")
      .select("series, period, value, updated_at")
      .like("series", "ipc.%.region.%")
      .order("period", { ascending: false })
      .limit(60),
  ]);
  if (main.error) throw main.error;
  if (regional.error) throw regional.error;
  const rows = main.data as Row[];

  const byMonth = new Map<string, MonthInflation>();
  const index = new Map<string, number>();
  for (const r of rows) {
    const p = month(r.period);
    const value = Number(r.value);
    if (r.series === "ipc.index.global") {
      index.set(p, value);
      continue;
    }
    let m = byMonth.get(p);
    if (!m) byMonth.set(p, (m = { period: p, global: null, local: null, imported: null }));
    const key = r.series.split(".")[2] as "global" | "local" | "imported";
    m[key] = value;
  }
  const months = [...byMonth.values()].sort((a, b) => a.period.localeCompare(b.period));
  const latest = [...months].reverse().find((m) => m.global !== null);
  if (!latest) throw new Error("Pas de données d'inflation");
  const period = latest.period;
  const yoyAt = (p: string) => byMonth.get(p)?.global ?? null;

  const indexPeriod = [...index.keys()].sort().at(-1) ?? null;
  const idx = indexPeriod === period ? index.get(period)! : null;
  const idxPrev = index.get(shift(period, -1));

  // Pouvoir d'achat : ce qui coûtait 1 000 gourdes il y a 1, 2, 3 ans… coûte
  // aujourd'hui 1 000 × indice actuel / indice d'alors.
  const purchase: PurchaseExample[] = [];
  if (idx !== null) {
    for (const years of [1, 2, 3, 5]) {
      const from = shift(period, -12 * years);
      const then = index.get(from);
      if (then) purchase.push({ from, cost: (1000 * idx) / then });
    }
  }

  // Régions : le dernier mois disponible (le tableau régional manque dans
  // quelques bulletins).
  const reg = regional.data as Row[];
  const regionPeriod = reg.length ? month(reg[0].period) : null;
  const regionValue = (kind: string, slug: string) => {
    const r = reg.find((x) => x.series === `ipc.${kind}.region.${slug}` && month(x.period) === regionPeriod);
    return r ? Number(r.value) : null;
  };

  return {
    period,
    yoy: latest.global!,
    yoyPrevious: yoyAt(shift(period, -1)),
    yoyYearAgo: yoyAt(shift(period, -12)),
    index: idx,
    mom: idx !== null && idxPrev ? (idx / idxPrev - 1) * 100 : null,
    months,
    regionPeriod,
    regions: REGIONS.map((r) => ({
      ...r,
      index: regionValue("index", r.slug),
      mom: regionValue("mom", r.slug),
      yoy: regionValue("yoy", r.slug),
    })),
    purchase,
    updatedAt: rows.reduce((a, r) => (r.updated_at > a ? r.updated_at : a), ""),
  };
}
