"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Menu des pages de données (« Done Ayiti »), séparé du menu de Konbit :
// affiché sous l'en-tête, sur toutes les pages du groupe (done). Défile
// horizontalement sur téléphone.

export const DATA_PAGES = [
  { href: "/meteo", label: "Meteo" },
  { href: "/to-dola", label: "To dola" },
  { href: "/enflasyon", label: "Enflasyon" },
  { href: "/transfe", label: "Transfè" },
  { href: "/pouvwa-acha", label: "Pouvwa acha" },
  { href: "/egzamen", label: "Egzamen" },
] as const;

export default function DataNav() {
  const path = usePathname();
  const bar = useRef<HTMLDivElement>(null);

  // Téléphone : l’onglet de la page ouverte reste visible dans la barre.
  useEffect(() => {
    const el = bar.current;
    const active = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (el && active) el.scrollLeft = Math.max(0, active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2);
  }, [path]);

  return (
    <nav aria-label="Done Ayiti" className="border-b border-white/10 bg-[#0b1238] text-white">
      <div ref={bar} className="relative mx-auto flex max-w-4xl items-center gap-1 overflow-x-auto px-4 sm:px-6 [scrollbar-width:none]">
        <Link
          href="/done"
          aria-current={path === "/done" ? "page" : undefined}
          className={`mr-2 shrink-0 whitespace-nowrap py-3 text-sm font-extrabold tracking-tight ${
            path === "/done" ? "text-white" : "text-white/80 hover:text-white"
          }`}
        >
          Done Ayiti
        </Link>
        <span aria-hidden className="mr-1 h-4 w-px shrink-0 bg-white/20" />
        {DATA_PAGES.map((p) => {
          const active = path === p.href || path.startsWith(`${p.href}/`);
          return (
            <Link
              key={p.href}
              href={p.href}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold ${
                active ? "border-white text-white" : "border-transparent text-white/70 hover:text-white"
              }`}
            >
              {p.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
