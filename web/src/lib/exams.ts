import { cacheLife, cacheTag } from "next/cache";
import { HAITI_TZ } from "@/lib/konbit-time";

// Page /egzamen : calendrier des examens d'État (MENFP) et lien vers les
// résultats officiels (BUNEXE). Règle : les résultats contiennent les noms des
// élèves, on ne les copie jamais ; on dit seulement quelle session est en
// ligne et on renvoie vers le site officiel.

export const MENFP_CALENDAR_PDF = "https://menfp.gouv.ht/assets/CALENDRIER_SCOLAIRE_2026_2027.pdf";
export const BUNEXE_RESULTS = "https://bunexe.work/resultatbac";
export const BUNEXE_HOME = "https://bunexe.work/";

export type ExamKind = "exam" | "registration" | "school";

export interface ExamDate {
  start: string; // AAAA-MM-JJ
  end: string;
  title: string; // kreyòl
  detail?: string;
  kind: ExamKind;
}

// Calendrier scolaire 2026-2027 du MENFP (PDF officiel, Direction de la
// planification et de la coopération externe). Recopié à la main : une
// dizaine de dates par an. À mettre à jour avec le calendrier 2027-2028.
export const SCHOOL_YEAR = "2026-2027";
export const EXAM_DATES: ExamDate[] = [
  { start: "2026-10-06", end: "2026-12-29", title: "Enskripsyon pou egzamen leta 2027", detail: "Depo fòmilè enskripsyon yo (BUNEXE)", kind: "registration" },
  { start: "2026-10-27", end: "2026-11-17", title: "Enskripsyon bak pèmanan desanm 2026", detail: "1ye sesyon (BUNEXE)", kind: "registration" },
  { start: "2026-12-14", end: "2026-12-17", title: "Bak pèmanan", kind: "exam" },
  { start: "2026-12-21", end: "2026-12-21", title: "Lekòl fèmen pou vakans Nwèl", kind: "school" },
  { start: "2027-01-04", end: "2027-01-04", title: "Lekòl rouvri", kind: "school" },
  { start: "2027-03-25", end: "2027-03-26", title: "Vakans Pak", kind: "school" },
  { start: "2027-06-14", end: "2027-06-17", title: "Egzamen ofisyèl 9e AF", detail: "Ak Sant Edikasyon Familyal, Lekòl Nòmal Enstititè, Fòmasyon Teknik ak Pwofesyonèl", kind: "exam" },
  { start: "2027-06-28", end: "2027-07-01", title: "Egzamen ofisyèl NS4 ak bak pèmanan", kind: "exam" },
  { start: "2027-07-02", end: "2027-07-02", title: "Vakans ete", kind: "school" },
];

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: HAITI_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export interface ExamsPage {
  today: string;
  /** Session de résultats affichée par BUNEXE (« Bac Haïtien Juillet 2026 »), si lisible. */
  latestResults: string | null;
}

// Le site BUNEXE est une application React : le titre de la dernière session
// (« Résultat du Bac Haïtien Juillet 2026 ») est écrit dans son JavaScript.
// On ne lit que ce titre, jamais de résultat.
async function readBunexeTitle(): Promise<string | null> {
  const headers = { "User-Agent": "Mozilla/5.0 (Konbit 509 ; egzamen)", Accept: "text/html" };
  const html = await (await fetch(BUNEXE_RESULTS, { headers })).text();
  const main = html.match(/\/static\/js\/main\.[0-9a-f]+\.chunk\.js/);
  if (!main) return null;
  const js = await (await fetch(new URL(main[0], BUNEXE_HOME), { headers })).text();
  const m = js.match(/"R(?:\\xe9|é)sultat du ([^"]{4,80})"/);
  if (!m) return null;
  const title = m[1].replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  return /20\d\d/.test(title) ? title : null;
}

export async function getExamsPage(): Promise<ExamsPage> {
  "use cache";
  cacheLife({ stale: 900, revalidate: 3600, expire: 86400 });
  cacheTag("exams");
  let latestResults: string | null = null;
  try {
    latestResults = await readBunexeTitle();
  } catch {
    latestResults = null;
  }
  return { today: DAY.format(new Date()), latestResults };
}

export function daysBetween(from: string, to: string): number {
  const d = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  return Math.round((d(to) - d(from)) / 86400000);
}

const MONTHS_HT = ["janvye", "fevriye", "mas", "avril", "me", "jen", "jiyè", "out", "septanm", "oktòb", "novanm", "desanm"];

/** « 14 – 17 jen 2027 », « 6 oktòb – 29 desanm 2026 », « 21 desanm 2026 ». */
export function formatRange(start: string, end: string): string {
  const [ys, ms, ds] = start.split("-").map(Number);
  const [ye, me, de] = end.split("-").map(Number);
  if (start === end) return `${ds} ${MONTHS_HT[ms - 1]} ${ys}`;
  if (ys === ye && ms === me) return `${ds} – ${de} ${MONTHS_HT[me - 1]} ${ye}`;
  if (ys === ye) return `${ds} ${MONTHS_HT[ms - 1]} – ${de} ${MONTHS_HT[me - 1]} ${ye}`;
  return `${ds} ${MONTHS_HT[ms - 1]} ${ys} – ${de} ${MONTHS_HT[me - 1]} ${ye}`;
}
