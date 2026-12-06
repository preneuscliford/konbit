import { playStoreLink } from "@/lib/site";

// Encart « l'app sur Google Play » des pages konbit : beaucoup de visiteurs y
// arrivent depuis Google ou un lien WhatsApp, sur téléphone, sans connaître l'app.
export default function AppPromo({
  campaign,
  text = "Rejwenn konbit yo, di « Mwen ladan » epi resevwa notifikasyon sou telefòn ou.",
}: {
  campaign: string;
  text?: string;
}) {
  return (
    <a
      href={playStoreLink(campaign)}
      className="group flex items-center gap-3 border-b border-stone-200 bg-blue-50/60 px-4 py-3 hover:bg-blue-50"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
        <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="currentColor">
          <path d="M3.6 2.3 13.4 12l-9.8 9.7c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1Zm11 11 2.4 2.4-11.2 6.4 8.8-8.8Zm3.6-3.7 3 1.7c.8.5.8 1.5 0 2l-3 1.7-2.7-2.7 2.7-2.7ZM5.8 1.9 17 8.3l-2.4 2.4-8.8-8.8Z" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-stone-900">
          Konbit 509 sou Google Play
        </span>
        <span className="block text-[13px] leading-snug text-stone-600">{text}</span>
      </span>
      <span className="shrink-0 rounded-full bg-brand px-3.5 py-1.5 text-sm font-bold text-white group-hover:opacity-90">
        Telechaje
      </span>
    </a>
  );
}
