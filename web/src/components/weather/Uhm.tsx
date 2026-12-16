import { UHM_SITE, type UhmBulletin, type VigilanceLevel } from "@/lib/weather";

// Vigilance et bulletin de l'UHM : textes officiels, repris mot pour mot (en
// français, comme l'UHM les publie). Couleur toujours doublée d'un libellé.

// Couleurs fixes (hex) : le bandeau est posé sur l'en-tête bleu dans les deux
// thèmes, et les teintes claires de Tailwind sont remappées en mode sombre.
const LEVELS: Record<VigilanceLevel, { box: string; dot: string; label: string }> = {
  vert: { box: "bg-[#ecfdf5] text-[#052e16] ring-[#6ee7b7]", dot: "bg-[#10b981]", label: "Vèt" },
  jaune: { box: "bg-[#fefce8] text-[#422006] ring-[#fde047]", dot: "bg-[#eab308]", label: "Jòn" },
  orange: { box: "bg-[#fff7ed] text-[#431407] ring-[#fdba74]", dot: "bg-[#f97316]", label: "Oranj" },
  rouge: { box: "bg-[#fef2f2] text-[#450a0a] ring-[#fca5a5]", dot: "bg-[#dc2626]", label: "Wouj" },
};

export function Vigilance({ uhm }: { uhm: UhmBulletin | null }) {
  if (!uhm?.vigilance) {
    return (
      <a href={`${UHM_SITE}vigilance.php`} className="block rounded-2xl bg-white/10 p-4 text-sm ring-1 ring-white/20 hover:bg-white/15">
        Vijilans UHM pa disponib kounye a. Gade sit UHM la →
      </a>
    );
  }
  const l = uhm.level ? LEVELS[uhm.level] : LEVELS.vert;
  return (
    <a
      href={`${UHM_SITE}vigilance.php`}
      className={`flex items-start gap-3 rounded-2xl p-4 ring-1 hover:brightness-[0.98] ${l.box}`}
    >
      <span className={`mt-1 size-3 shrink-0 rounded-full ${l.dot}`} aria-hidden />
      <span>
        <span className="block text-xs font-bold uppercase tracking-wider opacity-70">
          Vijilans UHM · {uhm.level ? l.label : "—"}
        </span>
        <span className="block font-bold">{uhm.vigilanceHt ?? uhm.vigilance}</span>
        {uhm.vigilanceHt && (
          <span className="block text-sm opacity-80" lang="fr">
            {uhm.vigilance}
          </span>
        )}
      </span>
    </a>
  );
}

export function UhmBulletinBlock({ uhm }: { uhm: UhmBulletin | null }) {
  if (!uhm?.title) {
    return (
      <p className="rounded-2xl border border-stone-200 bg-surface p-5 text-stone-600">
        Bilten UHM jodi a pa disponib sou paj sa a kounye a.{" "}
        <a href={UHM_SITE} className="font-semibold text-brand hover:underline">
          Gade l sou meteo-haiti.gouv.ht →
        </a>
      </p>
    );
  }
  const situation = uhm.sections.find((s) => s.title === "Situation");
  const rest = uhm.sections.filter((s) => s !== situation);
  return (
    <div lang="fr" className="rounded-2xl border border-stone-200 bg-surface p-5 shadow-sm sm:p-6">
      <p className="font-bold text-stone-900">{uhm.title}</p>
      {uhm.validity && <p className="text-sm text-stone-500">{uhm.validity}</p>}
      <div className="mt-4 space-y-5">
        {rest.map((s) => (
          <div key={s.title}>
            <h3 className="font-bold text-stone-900">{s.title}</h3>
            {s.bullets ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-stone-700">
                {s.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            ) : (
              s.items.map((i) => (
                <p key={i} className="mt-2 leading-relaxed text-stone-700">
                  {i}
                </p>
              ))
            )}
          </div>
        ))}
        {situation && (
          <details className="group">
            <summary className="cursor-pointer font-semibold text-brand">Situation synoptique (détails)</summary>
            {situation.items.map((i) => (
              <p key={i} className="mt-2 leading-relaxed text-stone-700">
                {i}
              </p>
            ))}
          </details>
        )}
      </div>
      <p className="mt-5 text-sm text-stone-500">
        Source : Unité hydrométéorologique d&apos;Haïti (UHM), texte officiel.{" "}
        <a href={UHM_SITE} className="font-semibold text-brand hover:underline">
          meteo-haiti.gouv.ht
        </a>
        {uhm.docUrl && (
          <>
            {" · "}
            <a href={uhm.docUrl} className="font-semibold text-brand hover:underline">
              Bulletin complet (.doc)
            </a>
          </>
        )}
      </p>
    </div>
  );
}
