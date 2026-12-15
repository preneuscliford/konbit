import { MONTHS } from "@/lib/konbit-time";
import { formatRate } from "@/lib/rates-format";

// Types et mise en forme de l'inflation (IPC de l'IHSI), sans dépendance
// serveur : utilisés aussi par le graphique (composant client).

/** Glissement annuel (en %) d'un mois, pour l'ensemble et par origine. */
export interface MonthInflation {
  /** « 2026-10 » */
  period: string;
  global: number | null;
  local: number | null;
  imported: number | null;
}

export const INFLATION_SERIES = [
  { key: "global", label: "Tout pwodui", short: "Total" },
  { key: "local", label: "Pwodui lokal", short: "Lokal" },
  { key: "imported", label: "Pwodui enpòte", short: "Enpòte" },
] as const;

export type InflationKey = (typeof INFLATION_SERIES)[number]["key"];

// « 2026-10 » → « oktòb 2026 »
export function formatMonth(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

// « 2026-10 » → « okt. 26 » (axe du graphique)
export function formatShortMonth(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return `${MONTHS[m - 1].slice(0, 3)}. ${String(y).slice(2)}`;
}

// 16,2 %
export function formatPercent(value: number, digits = 1): string {
  return `${formatRate(value, digits)} %`;
}

export function formatSignedPercent(value: number, digits = 1): string {
  return `${value >= 0 ? "+" : "−"}${formatPercent(Math.abs(value), digits)}`;
}
