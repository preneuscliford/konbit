import { DAYS, MONTHS } from "@/lib/konbit-time";

// Types et mise en forme des taux, sans dépendance serveur : utilisés aussi
// par le graphique (composant client).

export interface DayRate {
  /** Jour (heure d'Haïti), « 2026-12-07 ». */
  date: string;
  /** Taux de référence BRH publié ce jour-là. */
  brh: number | null;
  /** Marché P2P : dernier prix de vente du dollar relevé ce jour-là. */
  p2p: number | null;
}

// ─── Affichage ───────────────────────────────────────────────────────────────

// 130,95 (virgule décimale, espace pour les milliers, comme sur l'image Facebook).
export function formatRate(value: number, digits = 2): string {
  return value
    .toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .replace(/ | /g, " ");
}

// « 2026-12-07 » → « Lendi 7 desanm 2026 » (ou sans le jour de la semaine).
export function formatDay(date: string, weekday = true): string {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const text = `${d} ${MONTHS[m - 1]} ${y}`;
  if (!weekday) return text;
  const name = DAYS[wd];
  return `${name[0].toUpperCase()}${name.slice(1)} ${text}`;
}

// « 7 des. » : étiquettes courtes de l'axe du graphique.
export function formatShortDay(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1].slice(0, 3)}.`;
}
