// Référencement : mots-clés et données structurées (schema.org) partagés.
// Les gens cherchent surtout en français (« konbit Haïti », « entreprises
// haïtiennes ») et en kreyòl (« konbit Ayiti ») : les textes mêlent les deux.
import { articleHref, type Article } from "@/lib/article";
import type { Konbit } from "@/lib/data";
import { PLAY_STORE_URL, SITE_URL, displayName, excerpt } from "@/lib/site";
import { mediaUrl } from "@/lib/storage";

export const SITE_NAME = "Konbit 509";

// Lieu lisible pour un titre : « Okap, Ayiti », ou « Ayiti » pour un post qui
// vise tout le pays (commune « national », « Tout le territoire »).
// Un post mérite Google s'il a de quoi répondre à une recherche : un konbit
// (titre, lieu, dates), un article, ou au moins quelques phrases. Les messages
// courts (« bonjou », une photo seule) restent visibles mais en noindex :
// trop de pages maigres font baisser tout le site aux yeux de Google.
export const RICH_POST_MIN_CHARS = 140;

export function isRichKonbit(
  k: Pick<Konbit, "kind" | "title" | "starts_at" | "body" | "article">,
): boolean {
  if (k.article) return true;
  if (k.kind === "konbit" && k.title && k.starts_at) return true;
  return k.body.trim().length >= RICH_POST_MIN_CHARS;
}

export function placeLabel(communeSlug: string, communeName: string): string {
  return communeSlug === "national" ? "Ayiti" : `${communeName}, Ayiti`;
}

export const KEYWORDS = [
  "konbit",
  "konbit Ayiti",
  "konbit Haïti",
  "konbit Haiti",
  "konbit 509",
  "kombit",
  "coumbite",
  "Haïti",
  "Ayiti",
  "dyaspora ayisyen",
  "diaspora haïtienne",
  "communauté haïtienne",
  "kominote ayisyen",
  "entreprises haïtiennes",
  "biznis ayisyen",
  "marketplace Haïti",
  "Haiti marketplace",
  "achat vente Haïti",
  "services Haïti",
  "mache an liy Ayiti",
  "action communautaire Haïti",
  "bénévolat Haïti",
  "projets communautaires Haïti",
  "application haïtienne",
  "aplikasyon ayisyen",
  "kreyòl",
];

const ORGANIZATION = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon.svg`,
  email: "konbit@haitiscope.com",
  sameAs: [PLAY_STORE_URL],
  areaServed: { "@type": "Country", name: "Haiti" },
};

// Accueil : le site, l'organisation et l'appli Android.
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZATION,
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        alternateName: ["Konbit509", "Konbit Ayiti"],
        url: SITE_URL,
        inLanguage: ["ht", "fr"],
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "MobileApplication",
        name: SITE_NAME,
        operatingSystem: "Android",
        applicationCategory: "SocialNetworkingApplication",
        inLanguage: ["ht", "fr"],
        installUrl: PLAY_STORE_URL,
        url: SITE_URL,
        description:
          "Aplikasyon kominote ayisyen an : lanse konbit, rasanble moun pou aji ansanm, jwenn sèvis ak pwodui nan mache a. Application communautaire et marketplace haïtienne, en kreyòl et en français.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}

// Un konbit avec dates devient un événement ; un simple message, une
// publication de forum (avec ses réponses et J'aime).
export function konbitJsonLd(k: Konbit, commune: string) {
  // Post pour tout le pays : pas de commune précise, juste Haïti.
  const communeName = k.commune_slug === "national" ? "Ayiti" : commune;
  const url = `${SITE_URL}/k/${k.id}`;
  const author = {
    "@type": "Person",
    name: displayName(k.author_name, k.author_pseudo),
    url: k.author_pseudo ? `${SITE_URL}/u/${k.author_pseudo}` : undefined,
  };
  const images = k.media
    .filter((m) => m.type === "image")
    .map((m) => mediaUrl(m.path));

  if (k.kind === "konbit" && k.title && k.starts_at && k.ends_at) {
    return {
      "@context": "https://schema.org",
      "@type": "Event",
      name: k.title,
      description: excerpt(k.body, 300),
      url,
      startDate: k.starts_at,
      endDate: k.ends_at,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      isAccessibleForFree: true,
      inLanguage: "ht",
      image: images.length ? images : `${SITE_URL}/opengraph-image`,
      location: {
        "@type": "Place",
        name: k.address_detail ?? communeName,
        address: {
          "@type": "PostalAddress",
          streetAddress: k.address_detail ?? undefined,
          addressLocality: communeName,
          addressCountry: "HT",
        },
      },
      organizer: author,
      maximumAttendeeCapacity: k.max_participants ?? undefined,
      remainingAttendeeCapacity: k.max_participants
        ? Math.max(0, k.max_participants - k.participant_count)
        : undefined,
    };
  }

  return {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: excerpt(k.title ?? k.body, 110),
    text: k.body,
    url,
    datePublished: k.created_at,
    inLanguage: "ht",
    author,
    image: images.length ? images : undefined,
    contentLocation: {
      "@type": "Place",
      name: communeName,
      address: { "@type": "PostalAddress", addressLocality: communeName, addressCountry: "HT" },
    },
    commentCount: k.reply_count,
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: k.like_count,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: k.reply_count,
      },
    ],
  };
}

// Article (page /atik) : un vrai article pour Google, avec auteur, dates,
// image, nombre de mots et réactions.
export function articleJsonLd(k: Konbit, a: Article, commune: string) {
  const url = `${SITE_URL}${articleHref(k.id, a.slug)}`;
  const images = [
    ...(a.cover ? [a.cover.path] : []),
    ...a.blocks.flatMap((b) => (b.type === "img" ? [b.path] : [])),
  ].map(mediaUrl);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: excerpt(k.body, 300),
    url,
    mainEntityOfPage: url,
    image: images.length ? images : `${SITE_URL}/opengraph-image`,
    datePublished: a.created_at,
    dateModified: a.updated_at,
    inLanguage: "ht",
    wordCount: a.word_count,
    author: {
      "@type": "Person",
      name: displayName(k.author_name, k.author_pseudo),
      url: k.author_pseudo ? `${SITE_URL}/u/${k.author_pseudo}` : undefined,
    },
    publisher: ORGANIZATION,
    contentLocation:
      k.commune_slug === "national"
        ? { "@type": "Country", name: "Haiti" }
        : {
            "@type": "Place",
            name: commune,
            address: { "@type": "PostalAddress", addressLocality: commune, addressCountry: "HT" },
          },
    commentCount: k.reply_count,
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: k.like_count,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: k.reply_count,
      },
    ],
  };
}
