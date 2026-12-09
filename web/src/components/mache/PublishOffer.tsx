"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { refreshBusiness } from "@/app/actions/business";
import { useAuth } from "@/components/auth/AuthProvider";
import { inputClass } from "@/components/auth/PasswordInput";
import ItemEditor from "@/components/business/ItemEditor";
import { toast } from "@/components/Toaster";
import { PHONE_PATTERN, slugify, type Business } from "@/lib/business";
import {
  BusinessError,
  businessErrorMessage,
  fetchMyBusiness,
  saveBusiness,
} from "@/lib/business-actions";
import { offerCategoryFor } from "@/lib/mache";

// « Pibliye yon òf » : un compte Konbit suffit. La première fois, on demande
// seulement le WhatsApp (et la commune si le profil n'en a pas) en bas du
// formulaire ; le profil vendeur est créé en silence au moment de publier,
// avec le nom et la commune du profil Konbit.
export default function PublishOffer({
  communes,
}: {
  communes: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const { ready, userId, canPost, profile } = useAuth();
  const [seller, setSeller] = useState<Business | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState("");
  const [commune, setCommune] = useState("");
  // Profil créé pendant cette visite (un nouvel essai ne le recrée pas).
  const created = useRef<Business | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!canPost || !userId) {
      router.replace("/konekte?next=%2Fmache%2Fpibliye");
      return;
    }
    let cancelled = false;
    fetchMyBusiness(userId)
      .then((b) => !cancelled && setSeller(b))
      .catch((e) => !cancelled && setLoadError(businessErrorMessage(e)))
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [ready, canPost, userId, router]);

  if (!loaded || !userId)
    return (
      <p className="px-4 py-16 text-center text-stone-500">
        {loadError ?? "Chajman…"}
      </p>
    );

  if (seller && seller.status !== "visible")
    return (
      <p className="px-6 py-16 text-center text-stone-600">
        Pwofil vandè w la pa vizib pou kounye a. Ekri nou si w panse se yon erè.
      </p>
    );

  const displayName = (profile?.display_name || profile?.pseudo || "").trim();
  const profileCommune = profile?.commune_slug ?? "";
  const label = "mb-1.5 block text-sm font-semibold text-stone-700";

  async function createSeller(): Promise<number> {
    if (created.current) return created.current.id;
    const name = (displayName.length >= 2 ? displayName : `Vandè ${profile?.pseudo ?? ""}`)
      .trim()
      .slice(0, 60);
    const base = slugify(profile?.pseudo || name) || "vande";
    const padded = base.length < 3 ? `${base}-509` : base;
    for (let attempt = 0; attempt < 4; attempt++) {
      const slug =
        attempt === 0
          ? padded
          : `${padded.slice(0, 44)}-${Math.floor(100 + Math.random() * 900)}`;
      try {
        const b = await saveBusiness({
          slug,
          name,
          category: "services",
          commune_slug: profileCommune || commune,
          whatsapp: whatsapp.trim(),
          seller_kind: "person",
        });
        created.current = b;
        return b.id;
      } catch (err) {
        if (err instanceof BusinessError && err.code === "slug_taken") continue;
        throw err;
      }
    }
    throw new BusinessError("slug_taken");
  }

  const firstTime = !seller;

  return (
    <>
      {seller && (
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-4 py-3 text-sm">
          <span className="min-w-0 truncate text-stone-600">
            W ap pibliye kòm{" "}
            <strong className="text-stone-900">{seller.name}</strong>
          </span>
          <Link href="/biznis/fich" className="shrink-0 font-semibold text-brand">
            Modifye pwofil la
          </Link>
        </div>
      )}
      <ItemEditor
        inline
        businessId={seller?.id ?? null}
        userId={userId}
        item={null}
        defaultCategory={seller ? offerCategoryFor(seller.category) : undefined}
        resolveBusinessId={createSeller}
        validateExtra={
          firstTime
            ? () => {
                if (!PHONE_PATTERN.test(whatsapp.trim()))
                  return "Mete nimewo WhatsApp ou (egz. : 3712 3456) pou kliyan yo ka kontakte w.";
                if (!profileCommune && !commune) return "Chwazi komin ou.";
                return null;
              }
            : undefined
        }
        extraFields={
          firstTime ? (
            <fieldset className="space-y-4 rounded-2xl border border-stone-200 p-4">
              <legend className="px-1 text-sm font-bold text-stone-900">
                Kijan kliyan yo ap kontakte w
              </legend>
              <label className="block">
                <span className={label}>WhatsApp *</span>
                <input
                  value={whatsapp}
                  inputMode="tel"
                  maxLength={20}
                  onChange={(e) =>
                    setWhatsapp(e.target.value.replace(/[^\d +]/g, ""))
                  }
                  placeholder="3712 3456 oswa +1 305 …"
                  className={inputClass}
                />
              </label>
              {!profileCommune && (
                <label className="block">
                  <span className={label}>Komin ou *</span>
                  <select
                    value={commune}
                    onChange={(e) => setCommune(e.target.value)}
                    className={inputClass}
                  >
                    <option value="" disabled>
                      Chwazi…
                    </option>
                    {communes.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p className="text-xs text-stone-500">
                Kliyan yo kontakte w dirèk : Konbit 509 pa pran okenn kòb. Òf
                la ap parèt ak non pwofil ou
                {displayName ? ` (${displayName})` : ""}.
              </p>
            </fieldset>
          ) : null
        }
        onClose={() => router.back()}
        onSaved={async (saved) => {
          const slug = created.current?.slug ?? seller!.slug;
          await refreshBusiness([slug]);
          toast("Òf ou a pibliye.");
          router.push(`/b/${slug}/atik/${saved.id}`);
        }}
      />
    </>
  );
}
