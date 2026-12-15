import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { MonthPoint } from "@/lib/purchasing-format";
import { SUPABASE_URL } from "@/lib/storage";

export * from "@/lib/purchasing-format";

// Page /pouvwa-acha : croise le taux de référence BRH (moyenne mensuelle,
// data_series jeu « fx ») et l'indice des prix IHSI (ipc_series). Les deux
// sont collectés et contrôlés chaque jour sur la VPS haiti-data.
//
// L'IHSI ne donne pas l'indice général dans tous ses bulletins (surtout
// 2019-2023) ; il publie en revanche chaque mois le glissement annuel. Pour
// un mois sans indice : indice = indice d'il y a 12 mois × (1 + glissement),
// ou indice dans 12 mois ÷ (1 + glissement de ce mois-là). Ces mois sont
// marqués « derived » et signalés sur la page.

const supabase = createClient(SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export interface PurchasingPage {
  months: MonthPoint[];
  /** Dernier mois où l'on a le taux et l'indice. */
  latest: MonthPoint;
  derivedCount: number;
  updatedAt: string;
}

const month = (date: string) => date.slice(0, 7);

function shift(period: string, months: number): string {
  const [y, m] = period.split("-").map(Number);
  const t = y * 12 + (m - 1) + months;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export async function getPurchasingPage(): Promise<PurchasingPage> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 7 * 86400 });
  cacheTag("inflation");

  const [fxRes, ipcRes] = await Promise.all([
    supabase.from("data_series").select("period, value, updated_at").eq("series", "fx.brh.ref").order("period").limit(1000),
    supabase
      .from("ipc_series")
      .select("series, period, value, updated_at")
      .in("series", ["ipc.index.global", "ipc.yoy.global"])
      .order("period")
      .limit(1000),
  ]);
  if (fxRes.error) throw fxRes.error;
  if (ipcRes.error) throw ipcRes.error;

  const fx = new Map(fxRes.data.map((r) => [month(r.period), Number(r.value)]));
  const index = new Map<string, number>();
  const yoy = new Map<string, number>();
  for (const r of ipcRes.data) {
    (r.series === "ipc.index.global" ? index : yoy).set(month(r.period), Number(r.value));
  }

  // Compléter l'indice à partir des glissements annuels, en plusieurs passes.
  const derived = new Set<string>();
  const periods = [...fx.keys()].sort();
  for (let pass = 0; pass < 12; pass++) {
    let added = false;
    for (const p of periods) {
      if (index.has(p)) continue;
      const back = index.get(shift(p, -12));
      const fwd = index.get(shift(p, 12));
      const g = yoy.get(p);
      const gNext = yoy.get(shift(p, 12));
      let v: number | undefined;
      if (back !== undefined && g !== undefined) v = back * (1 + g / 100);
      else if (fwd !== undefined && gNext !== undefined) v = fwd / (1 + gNext / 100);
      if (v !== undefined) {
        index.set(p, v);
        derived.add(p);
        added = true;
      }
    }
    if (!added) break;
  }

  const months: MonthPoint[] = periods
    .filter((p) => index.has(p))
    .map((p) => ({ period: p, fx: fx.get(p)!, index: index.get(p)!, derived: derived.has(p) }));
  const latest = months.at(-1);
  if (!latest) throw new Error("Pas de données de pouvoir d'achat");

  const updatedAt = [...fxRes.data, ...ipcRes.data].reduce((a, r) => (r.updated_at > a ? r.updated_at : a), "");
  return { months, latest, derivedCount: months.filter((m) => m.derived).length, updatedAt };
}
