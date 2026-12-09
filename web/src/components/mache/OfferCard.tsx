import Image from "next/image";
import Link from "next/link";
import { PinIcon, StoreIcon, UserIcon, VerifiedIcon } from "@/components/Icons";
import { areaLabel, formatOfferPrice, offerCategory, type Offer } from "@/lib/mache";
import { mediaUrl } from "@/lib/storage";

// Carte d'une offre dans le mache (inspirée des « gigs ») : photo, vendeur,
// titre, lieu et prix. Toute la carte mène à la page de l'offre.
export default function OfferCard({
  offer: o,
  communeName,
  priority = false,
}: {
  offer: Offer;
  communeName: string;
  priority?: boolean;
}) {
  const photo = o.photos[0];
  const SellerIcon = o.seller.seller_kind === "person" ? UserIcon : StoreIcon;

  return (
    <Link
      href={`/b/${o.seller.slug}/atik/${o.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-surface transition hover:shadow-md"
    >
      <span className="relative block aspect-[4/3] bg-stone-100">
        {photo ? (
          <Image
            src={mediaUrl(photo.path)}
            alt=""
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, 290px"
            className="object-cover transition group-hover:scale-[1.02]"
          />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-brand/10 to-brand-red/10 px-3 text-center">
            <span className="text-sm font-bold text-brand">
              {offerCategory(o.category).label}
            </span>
          </span>
        )}
        {!o.available && (
          <span className="absolute left-2 top-2 rounded-full bg-stone-900/80 px-2 py-0.5 text-xs font-bold text-white">
            Pa disponib
          </span>
        )}
      </span>

      <span className="flex flex-1 flex-col gap-1.5 p-3">
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-stone-600">
          <span className="relative flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-stone-100">
            {o.seller.logo_path ? (
              <Image
                src={mediaUrl(o.seller.logo_path)}
                alt=""
                fill
                sizes="20px"
                className="object-cover"
              />
            ) : (
              <SellerIcon className="h-3 w-3 text-brand" />
            )}
          </span>
          <span className="truncate">{o.seller.name}</span>
          {o.seller.verified && (
            <VerifiedIcon className="h-3.5 w-3.5 shrink-0 text-brand" />
          )}
        </span>

        <span className="line-clamp-2 text-[15px] font-bold leading-snug text-stone-900 group-hover:text-brand">
          {o.name}
        </span>

        <span className="flex items-center gap-1 text-xs text-stone-500">
          <PinIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {o.area === "remote" ? areaLabel(o.area) : communeName}
            {o.area === "travel" || o.area === "delivery"
              ? ` · ${areaLabel(o.area)}`
              : ""}
          </span>
        </span>

        <span className="mt-auto border-t border-stone-100 pt-2 text-sm font-extrabold text-stone-900">
          {formatOfferPrice(o)}
        </span>
      </span>
    </Link>
  );
}
