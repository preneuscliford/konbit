// Mise en forme météo, utilisable côté serveur et côté client.

export type WeatherCondition =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "wind"
  | "rain"
  | "showers"
  | "thunderstorm"
  | "snow";

export interface HourPoint {
  time: string; // « 2026-12-16T14:00:00 », heure d'Haïti
  tempC: number;
  condition: WeatherCondition;
  isDay: boolean;
  precipProbability: number;
  precipMm: number;
  windKph: number;
}

export interface DayPoint {
  date: string; // AAAA-MM-JJ
  condition: WeatherCondition;
  tempMinC: number;
  tempMaxC: number;
  precipProbability: number;
  precipMm: number;
  windKph: number;
  sunrise: string;
  sunset: string;
}

const CONDITIONS: Record<WeatherCondition, { ht: string; fr: string; day: string; night: string }> = {
  clear: { ht: "Solèy", fr: "Ensoleillé", day: "☀️", night: "🌙" },
  "partly-cloudy": { ht: "Kèk nwaj", fr: "Partiellement nuageux", day: "⛅", night: "☁️" },
  cloudy: { ht: "Nwaj", fr: "Nuageux", day: "☁️", night: "☁️" },
  fog: { ht: "Bwouya", fr: "Brouillard", day: "🌫️", night: "🌫️" },
  wind: { ht: "Van", fr: "Venteux", day: "💨", night: "💨" },
  rain: { ht: "Lapli", fr: "Pluie", day: "🌧️", night: "🌧️" },
  showers: { ht: "Ti lapli", fr: "Averses", day: "🌦️", night: "🌧️" },
  thunderstorm: { ht: "Loraj", fr: "Orages", day: "⛈️", night: "⛈️" },
  snow: { ht: "Nèj", fr: "Neige", day: "❄️", night: "❄️" },
};

export const conditionLabel = (c: WeatherCondition) => (CONDITIONS[c] ?? CONDITIONS.cloudy).ht;
export const conditionLabelFr = (c: WeatherCondition) => (CONDITIONS[c] ?? CONDITIONS.cloudy).fr;
export const conditionIcon = (c: WeatherCondition, isDay = true) =>
  (CONDITIONS[c] ?? CONDITIONS.cloudy)[isDay ? "day" : "night"];

export const formatTemp = (t: number) => `${Math.round(t)}°`;

/** Pluie : on n'affiche la probabilité qu'à partir de 10 %. */
export const formatRain = (p: number) => (p >= 10 ? `${Math.round(p / 5) * 5} %` : "—");

const DAYS_HT = ["Dimanch", "Lendi", "Madi", "Mèkredi", "Jedi", "Vandredi", "Samdi"];
const MONTHS_HT = ["janvye", "fevriye", "mas", "avril", "me", "jen", "jiyè", "out", "septanm", "oktòb", "novanm", "desanm"];

/** « Jedi 17 desanm », ou « Jodi a » / « Demen » par rapport à `today`. */
export function formatWeatherDay(date: string, today?: string): string {
  if (today) {
    if (date === today) return "Jodi a";
    if (date === addDays(today, 1)) return "Demen";
  }
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS_HT[wd]} ${d} ${MONTHS_HT[m - 1]}`;
}

export const shortWeekday = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return DAYS_HT[new Date(Date.UTC(y, m - 1, d)).getUTCDay()].slice(0, 3);
};

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** « 14h » à partir de « 2026-12-16T14:00:00 ». */
export const formatHour = (time: string) => `${Number(time.slice(11, 13))}h`;
