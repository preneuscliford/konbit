import Image from "next/image";
import Link from "next/link";
import AccountMenu from "@/components/auth/AccountMenu";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { MapIcon } from "@/components/Icons";
import { LEGAL, playStoreLink } from "@/lib/site";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <Image
        src="/logo.png"
        alt=""
        width={36}
        height={34}
        priority
        className="h-[34px] w-9 object-contain"
      />
      {/* Téléphone : le logo seul, pour laisser la place au bouton « Konbit yo ». */}
      <span className="whitespace-nowrap text-lg font-extrabold tracking-tight text-brand max-sm:sr-only">
        Konbit 509
      </span>
    </Link>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-surface/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Logo />
        {/* Menu de Konbit. Les pages de données (to dola, enflasyon, transfè,
            pouvwa acha) ont leur propre menu : une seule entrée « Done » ici. */}
        <nav className="hidden items-center gap-7 whitespace-nowrap text-sm font-semibold text-stone-600 md:flex">
          <Link href="/konbit" className="hover:text-brand">
            Konbit yo
          </Link>
          <Link href="/mache" className="hover:text-brand">
            Mache
          </Link>
          <Link href="/kat" className="hover:text-brand">
            Map
          </Link>
          <Link href="/done" className="hover:text-brand">
            Done
          </Link>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Téléphone et tablette : le menu est masqué ; « Konbit yo » (la page
              que les visiteurs cherchent) et la carte restent en accès direct. */}
          <Link
            href="/konbit"
            className="whitespace-nowrap rounded-full bg-brand px-3.5 py-1.5 text-sm font-bold text-white hover:opacity-90 md:hidden"
          >
            Konbit yo
          </Link>
          <Link
            href="/kat"
            aria-label="Map"
            title="Map"
            className="rounded-full p-2 text-stone-700 hover:text-brand md:hidden"
          >
            <MapIcon className="h-5 w-5" />
          </Link>
          <ThemeToggle className="p-2" />
          <span className="hidden sm:inline-flex">
            <AppButton small />
          </span>
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

export function AppButton({
  small = false,
  light = false,
  campaign = "site",
}: {
  small?: boolean;
  light?: boolean;
  campaign?: string;
}) {
  return (
    <a
      href={playStoreLink(campaign)}
      className={`inline-flex items-center gap-2 rounded-full font-bold transition hover:-translate-y-0.5 ${
        light
          ? "bg-white text-brand shadow-lg shadow-black/10"
          : "bg-brand text-white shadow-md shadow-brand/20"
      } ${small ? "px-4 py-2 text-sm" : "px-6 py-3.5"}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className={small ? "h-4 w-4" : "h-5 w-5"}
        fill="currentColor"
      >
        <path d="M3.6 2.3 13.4 12l-9.8 9.7c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1Zm11 11 2.4 2.4-11.2 6.4 8.8-8.8Zm3.6-3.7 3 1.7c.8.5.8 1.5 0 2l-3 1.7-2.7-2.7 2.7-2.7ZM5.8 1.9 17 8.3l-2.4 2.4-8.8-8.8Z" />
      </svg>
      {small ? "Telechaje" : "Telechaje sou Google Play"}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-stone-200 bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] sm:px-6">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-stone-500">
            Aplikasyon kominote gratis pou Ayiti ak dyaspora a : pataje lide,
            pwojè ak diskisyon, epi aji ansanm.
          </p>
        </div>
        <div className="text-sm">
          <p className="font-bold text-stone-900">Konbit 509</p>
          <ul className="mt-3 space-y-2 text-stone-500">
            <li>
              <Link href="/konbit" className="hover:text-brand">
                Tout konbit yo
              </Link>
            </li>
            <li>
              <Link href="/mache" className="hover:text-brand">
                Mache (sèvis ak pwodui)
              </Link>
            </li>
            <li>
              <Link href="/kat" className="hover:text-brand">
                Map
              </Link>
            </li>
            <li>
              <a href={playStoreLink("footer")} className="hover:text-brand">
                Aplikasyon an sou Google Play
              </a>
            </li>
            <li>
              <a
                href="mailto:konbit@haitiscope.com"
                className="hover:text-brand"
              >
                Kontakte nou
              </a>
            </li>
            <li>
              <a href="https://haitiscope.com" className="hover:text-brand">
                HaitiScope
              </a>
            </li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-bold text-stone-900">
            <Link href="/done" className="hover:text-brand">
              Done Ayiti
            </Link>
          </p>
          <ul className="mt-3 space-y-2 text-stone-500">
            <li>
              <Link href="/meteo" className="hover:text-brand">
                Meteo Ayiti
              </Link>
            </li>
            <li>
              <Link href="/to-dola" className="hover:text-brand">
                To dola jodi a
              </Link>
            </li>
            <li>
              <Link href="/enflasyon" className="hover:text-brand">
                Enflasyon an Ayiti
              </Link>
            </li>
            <li>
              <Link href="/transfe" className="hover:text-brand">
                Transfè dyaspora a
              </Link>
            </li>
            <li>
              <Link href="/pouvwa-acha" className="hover:text-brand">
                Pouvwa acha
              </Link>
            </li>
            <li>
              <Link href="/egzamen" className="hover:text-brand">
                Egzamen leta
              </Link>
            </li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="font-bold text-stone-900">Legal</p>
          <ul className="mt-3 space-y-2 text-stone-500">
            <li>
              <a href={LEGAL.terms} className="hover:text-brand">
                Kondisyon itilizasyon
              </a>
            </li>
            <li>
              <a href={LEGAL.privacy} className="hover:text-brand">
                Konfidansyalite
              </a>
            </li>
            <li>
              <a href={LEGAL.childSafety} className="hover:text-brand">
                Sekirite timoun
              </a>
            </li>
          </ul>
        </div>
      </div>
      <p className="border-t border-stone-100 py-4 text-center text-xs text-stone-400">
        © 2026 Konbit 509 · yon pwojè HaitiScope
      </p>
    </footer>
  );
}
