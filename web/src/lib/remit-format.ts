import { formatRate } from "@/lib/rates-format";

export { formatMonth, formatShortMonth, formatPercent, formatSignedPercent } from "@/lib/inflation-format";

// Types et mise en forme des transferts de la diaspora (BRH), sans
// dépendance serveur : utilisés aussi par le graphique (composant client).

export interface MonthRemit {
  /** « 2026-10 » */
  period: string;
  /** Dollars reçus de l'étranger dans le mois. */
  received: number | null;
  /** Dollars expédiés à l'étranger dans le mois. */
  sent: number | null;
}

// 438 590 964 → « 438,6 milyon » ; 5 179 000 000 → « 5,18 milya »
export function formatDollars(value: number, digits?: number): string {
  if (value >= 1e9) return `${formatRate(value / 1e9, digits ?? 2)} milya`;
  if (value >= 1e6) return `${formatRate(value / 1e6, digits ?? 1)} milyon`;
  return formatRate(value, 0);
}

// Nombres entiers : 2 324 795
export function formatCount(value: number): string {
  return formatRate(value, 0);
}
