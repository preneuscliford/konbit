import type { Metadata } from "next";
import Link from "next/link";
import { AppButton } from "@/components/SiteChrome";
import JsonLd from "@/components/seo/JsonLd";
import { SITE_NAME } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import {
  BUNEXE_HOME,
  BUNEXE_RESULTS,
  EXAM_DATES,
  MENFP_CALENDAR_PDF,
  SCHOOL_YEAR,
  daysBetween,
  formatRange,
  getExamsPage,
  type ExamDate,
} from "@/lib/exams";

// « Egzamen leta » : calendrier officiel du MENFP et lien vers les résultats
// BUNEXE. Les recherches « résultat 9ème », « résultat NS4 », « menfp
// résultat » battent des records à chaque session. On ne copie jamais de
// résultat (noms d'élèves) : seulement la session en ligne et le lien officiel.

const PATH = "/egzamen";

const FAQ = [
  {
    q: "Ki kote pou m wè rezilta egzamen leta yo ?",
    a: "Rezilta ofisyèl yo (9e AF, NS4, bak pèmanan) se sou sit BUNEXE a, bunexe.work, yo pibliye yo. Se Biwo Nasyonal Egzamen Leta (BUNEXE) ki depann de Ministè Edikasyon Nasyonal (MENFP). Konbit 509 pa pibliye rezilta pèsonn : nou montre sèlman ki sesyon ki disponib ak lyen ofisyèl la.",
  },
  {
    q: "Où voir les résultats du bac en Haïti ?",
    a: "Les résultats officiels des examens d'État (9e année fondamentale, NS4, bac permanent) sont publiés par le BUNEXE (MENFP) sur bunexe.work. Cette page indique la session de résultats en ligne, le calendrier officiel des examens 2026-2027 et le lien vers le site officiel. Elle ne reproduit aucun résultat.",
  },
  {
    q: "Ki lè egzamen 9e AF ak NS4 yo ap fèt an 2027 ?",
    a: "Dapre kalandriye ofisyèl MENFP a pou ane 2026-2027 : egzamen 9e AF yo soti 14 rive 17 jen 2027, egzamen NS4 ak bak pèmanan yo soti 28 jen rive 1ye jiyè 2027.",
  },
  {
    q: "Èske gen moun ki ka vann mwen rezilta a oswa diplòm nan ?",
    a: "Non. Pa peye pèsonn pou rezilta oswa pou yon diplòm. Se sou sit ofisyèl BUNEXE a sèlman pou w verifye rezilta w ak diplòm ou. Mefye w ak paj ak gwoup ki mande lajan oswa enfòmasyon pèsonèl.",
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const p = await getExamsPage();
  const res = p.latestResults ? ` Dènye rezilta : ${p.latestResults}.` : "";
  return {
    title: "Résultat bac Haïti, 9e AF, NS4 : calendrier des examens 2027 | Egzamen leta",
    description: `Egzamen leta Ayiti : kalandriye ofisyèl MENFP ${SCHOOL_YEAR} (9e AF, NS4, bak pèmanan) ak lyen rezilta ofisyèl BUNEXE.${res} Calendrier et résultats des examens d'État.`,
    alternates: { canonical: PATH },
    keywords: ["résultat bac Haïti", "résultat 9ème", "résultat NS4", "menfp résultat", "bunexe", "examens d'État Haïti", "calendrier examens 2027", "rezilta bak"],
    openGraph: { title: "Egzamen leta : kalandriye ak rezilta", url: PATH, type: "website" },
  };
}

const KIND: Record<ExamDate["kind"], { label: string; cls: string }> = {
  exam: { label: "Egzamen", cls: "bg-red-50 text-brand-red" },
  registration: { label: "Enskripsyon", cls: "bg-blue-50 text-brand" },
  school: { label: "Lekòl", cls: "bg-stone-100 text-stone-600" },
};

function status(d: ExamDate, today: string): string {
  if (today > d.end) return "Fini";
  if (today >= d.start) return "Kounye a";
  const n = daysBetween(today, d.start);
  return n === 1 ? "Demen" : `Nan ${n} jou`;
}

export default async function ExamsPage() {
  const p = await getExamsPage();
  const next = EXAM_DATES.find((d) => d.kind === "exam" && p.today <= d.end);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${SITE_URL}${PATH}`,
              url: `${SITE_URL}${PATH}`,
              name: "Egzamen leta Ayiti : kalandriye ak rezilta",
              inLanguage: ["ht", "fr"],
              isPartOf: { "@id": `${SITE_URL}/#website` },
            },
            ...EXAM_DATES.filter((d) => d.kind === "exam").map((d) => ({
              "@type": "Event",
              name: d.title,
              startDate: d.start,
              endDate: d.end,
              eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
              eventStatus: "https://schema.org/EventScheduled",
              location: { "@type": "Country", name: "Haïti" },
              organizer: { "@type": "GovernmentOrganization", name: "MENFP / BUNEXE", url: BUNEXE_HOME },
            })),
            {
              "@type": "FAQPage",
              mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ],
        }}
      />

      <section className="bg-gradient-to-br from-brand to-[#0b1238] text-white">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
          <p className="text-sm font-bold uppercase tracking-wider text-white/70">MENFP · BUNEXE</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Egzamen leta : kalandriye ak rezilta</h1>
          <p className="mt-3 max-w-2xl text-white/80">
            Dat ofisyèl egzamen 9e AF, NS4 ak bak pèmanan yo, ak lyen rezilta ofisyèl yo.{" "}
            <span lang="fr">Calendrier et résultats des examens d&apos;État en Haïti.</span>
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <a href={BUNEXE_RESULTS} className="rounded-2xl bg-white p-5 text-[#0b1766] shadow-lg hover:brightness-[0.98]">
              <p className="text-sm font-semibold text-[#4a5590]">Rezilta ofisyèl ki sou BUNEXE kounye a</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight">{p.latestResults ?? "Gade sou sit BUNEXE a"}</p>
              <p className="mt-3 text-sm font-bold text-[#1E40C8]">Wè rezilta w sou bunexe.work →</p>
            </a>
            {next && (
              <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20">
                <p className="text-sm font-semibold text-white/80">Pwochen egzamen</p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight">{next.title}</p>
                <p className="mt-2 font-semibold text-white/85">
                  {formatRange(next.start, next.end)} · {status(next, p.today)}
                </p>
              </div>
            )}
          </div>
          <p className="mt-4 text-sm text-white/70">
            {SITE_NAME} pa pibliye rezilta pèsonn. Pa janm peye pou yon rezilta oswa yon diplòm.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Kalandriye {SCHOOL_YEAR}</h2>
        <p className="mt-1 text-stone-600">Dat ofisyèl MENFP yo pou egzamen leta yo ak lavi lekòl la.</p>
        <ol className="mt-5 divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-surface shadow-sm">
          {EXAM_DATES.map((d) => {
            const s = status(d, p.today);
            const past = s === "Fini";
            return (
              <li key={d.start + d.title} className={`flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3 sm:flex-nowrap ${past ? "opacity-55" : ""}`}>
                <span className="w-full shrink-0 text-sm font-semibold tabular-nums text-stone-700 sm:w-52">{formatRange(d.start, d.end)}</span>
                <span className="flex-1">
                  <span className="font-bold text-stone-900">{d.title}</span>
                  {d.detail && <span className="block text-sm text-stone-500">{d.detail}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${KIND[d.kind].cls}`}>{KIND[d.kind].label}</span>
                  <span className={`text-sm ${s === "Kounye a" ? "font-bold text-brand-red" : "text-stone-500"}`}>{s}</span>
                </span>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-stone-500">
          Sous : Ministè Edikasyon Nasyonal ak Fòmasyon Pwofesyonèl (MENFP),{" "}
          <a href={MENFP_CALENDAR_PDF} className="text-brand hover:underline">
            kalandriye eskolè {SCHOOL_YEAR} (PDF)
          </a>
          . Si MENFP chanje yon dat, se dat ofisyèl la ki konte.
        </p>
      </section>

      <section className="mx-auto max-w-4xl px-4 pb-4 sm:px-6">
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-blue-50 p-6 sm:flex-row sm:items-center">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-stone-900">Pa rate dat egzamen yo</h2>
            <p className="mt-1 text-stone-600">Aplikasyon {SITE_NAME} la : enfòmasyon itil chak jou sou telefòn ou, gratis.</p>
          </div>
          <AppButton campaign="egzamen" />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Kesyon moun poze</h2>
        <div className="mt-6 space-y-6">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3 className="text-lg font-bold text-stone-900">{f.q}</h3>
              <p className="mt-2 leading-relaxed text-stone-600">{f.a}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/meteo" className="text-brand hover:underline">
            Meteo Ayiti →
          </Link>
          <Link href="/done" className="text-brand hover:underline">
            Done Ayiti →
          </Link>
        </p>
      </section>
    </>
  );
}
