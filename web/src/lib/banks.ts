import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/storage";

// Page /to-dola : taux affichés par chaque banque (BRH, relevés chaque jour
// par la VPS haiti-data, jeu « banks ») et dollar en pesos dominicains
// (Banque centrale dominicaine, jeu « dop »). Le taux gourde/peso n'est
// publié par personne : on le calcule (taux de référence BRH ÷ taux BCRD) et
// la page le dit.

const supabase = createClient(SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const BANK_NAMES: Record<string, string> = {
  bnc: "BNC",
  buh: "BUH",
  capital: "Capital Bank",
  sogebank: "Sogebank",
  sogebel: "Sogebel",
  unibank: "Unibank",
  citibank: "Citibank",
  bph: "BPH",
};

export interface BankRate {
  slug: string;
  name: string;
  /** Prix auquel la banque achète 1 dollar (ce que vous recevez). */
  buy: number;
  /** Prix auquel la banque vend 1 dollar (ce que vous payez). */
  sell: number;
  /** Variation du prix de vente depuis le relevé précédent. */
  sellChange: number | null;
}

export interface BankRatesPage {
  date: string; // AAAA-MM-JJ, date affichée par la BRH
  previousDate: string | null;
  banks: BankRate[];
  brhRef: number | null;
  peso: {
    date: string;
    /** Pesos pour 1 dollar (BCRD), achat et vente. */
    buy: number;
    sell: number;
    /** Gourdes pour 1 peso : référence BRH ÷ milieu BCRD (calcul). */
    htgPerPeso: number | null;
  } | null;
}

interface Row {
  series: string;
  period: string;
  value: number | string;
}

export async function getBankRatesPage(): Promise<BankRatesPage | null> {
  "use cache";
  cacheLife({ stale: 900, revalidate: 3600, expire: 86400 });
  cacheTag("banks");

  const [banks, dop] = await Promise.all([
    supabase.from("data_series").select("series, period, value").eq("dataset", "banks").order("period", { ascending: false }).limit(60),
    supabase.from("data_series").select("series, period, value").eq("dataset", "dop").order("period", { ascending: false }).limit(2),
  ]);
  if (banks.error || dop.error) return null;
  const rows = banks.data as Row[];
  if (!rows.length) return null;

  const dates = [...new Set(rows.map((r) => r.period))].sort().reverse();
  const [date, previousDate = null] = dates;
  const at = (d: string | null, series: string) => {
    const r = rows.find((x) => x.period === d && x.series === series);
    return r ? Number(r.value) : null;
  };

  const slugs = [...new Set(rows.filter((r) => r.period === date && r.series.endsWith(".sell")).map((r) => r.series.split(".")[1]))];
  const list: BankRate[] = [];
  for (const slug of slugs) {
    const buy = at(date, `banks.${slug}.buy`);
    const sell = at(date, `banks.${slug}.sell`);
    if (buy === null || sell === null) continue;
    const prev = at(previousDate, `banks.${slug}.sell`);
    list.push({ slug, name: BANK_NAMES[slug] ?? slug, buy, sell, sellChange: prev === null ? null : sell - prev });
  }
  if (!list.length) return null;
  list.sort((a, b) => a.sell - b.sell || b.buy - a.buy || a.name.localeCompare(b.name));

  const brhRef = at(date, "banks.brh.ref");
  const d = dop.data as Row[];
  const dBuy = d.find((r) => r.series === "dop.bcrd.buy");
  const dSell = d.find((r) => r.series === "dop.bcrd.sell");
  const peso =
    dBuy && dSell && dBuy.period === dSell.period
      ? {
          date: dBuy.period,
          buy: Number(dBuy.value),
          sell: Number(dSell.value),
          htgPerPeso: brhRef ? brhRef / ((Number(dBuy.value) + Number(dSell.value)) / 2) : null,
        }
      : null;

  return { date, previousDate, banks: list, brhRef, peso };
}
