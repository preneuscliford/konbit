"use client";

import { useRouter } from "next/navigation";
import { macheHref } from "@/lib/mache";

// Choix de la commune du mache : garde la catégorie, change d'adresse
// (/mache/<kategori>/<komin>, pages que Google peut indexer).
export default function CommuneSelect({
  communes,
  value,
  category,
}: {
  communes: { slug: string; name: string }[];
  value: string;
  category: string;
}) {
  const router = useRouter();

  return (
    <select
      value={value}
      aria-label="Komin"
      onChange={(e) => router.push(macheHref(category, e.target.value))}
      className="min-w-0 max-w-[48%] rounded-full border border-stone-300 bg-surface px-4 py-2 text-sm font-semibold text-stone-800 outline-none focus:border-brand"
    >
      <option value="">Tout komin yo</option>
      {communes.map((c) => (
        <option key={c.slug} value={c.slug}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
