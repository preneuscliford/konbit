export { formatMonth, formatShortMonth, formatPercent, formatSignedPercent } from "@/lib/inflation-format";

// Pouvoir d'achat : données mensuelles et calculs, sans dépendance serveur
// (utilisés aussi par le calculateur et le graphique, composants client).

export interface MonthPoint {
  /** « 2026-10 » */
  period: string;
  /** Taux de référence BRH, gourdes pour 1 dollar, moyenne du mois. */
  fx: number;
  /** Indice général des prix IHSI (base 100 en 2017-2018). */
  index: number;
  /** Indice recalculé à partir du glissement annuel (mois sans indice publié). */
  derived: boolean;
}

/** Combien de gourdes d'aujourd'hui (mois `to`) vaut une somme en gourdes du mois `from`. */
export function gourdesToday(amount: number, from: MonthPoint, to: MonthPoint): number {
  return (amount * to.index) / from.index;
}

/**
 * Pouvoir d'achat en Haïti d'une somme en dollars envoyée au mois `from`,
 * exprimé en gourdes du mois `to` : on la change au taux de `from`, puis on
 * la corrige de la hausse des prix entre `from` et `to`.
 */
export function dollarsInTodayGourdes(amount: number, from: MonthPoint, to: MonthPoint): number {
  return gourdesToday(amount * from.fx, from, to);
}

/** Variation (en %) de ce que la même somme en dollars permet d'acheter en Haïti. */
export function dollarPowerChange(from: MonthPoint, to: MonthPoint): number {
  return ((to.fx / from.fx) * (from.index / to.index) - 1) * 100;
}

/** Variation (en %) de ce que la même somme en gourdes permet d'acheter. */
export function gourdePowerChange(from: MonthPoint, to: MonthPoint): number {
  return (from.index / to.index - 1) * 100;
}
