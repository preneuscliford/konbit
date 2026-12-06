// Notifications du jour, appelée toutes les 10 minutes par pg_cron
// (migration 20261207120000_daily_push.sql) :
//   · 8h–10h (heure d'Haïti) : la gourde, marché P2P puis taux BRH ;
//   · 12h–14h et 19h–21h : la publication la plus populaire des dernières 24 h.
// Chaque fenêtre de 2 heures compte 12 tranches de 10 minutes ; chaque compte
// tombe dans une tranche tirée au hasard (change chaque jour).
//
// Pourquoi verify_jwt = false sans risque : l'appelant ne choisit rien. La
// fonction lit l'heure elle-même, ne fait rien hors des fenêtres, et réserve
// chaque tranche (push_digests, unique) avant d'envoyer : un appel répété ou
// malveillant ne peut ni changer le texte, ni envoyer une deuxième fois.
// Seul { "dry": true } accepte un créneau choisi, et n'envoie rien.
import { createClient } from "npm:@supabase/supabase-js@2";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const RATES_URL = "https://api.haitiscope.com/api/v1/rates/latest";
const TZ = "America/Port-au-Prince";

type Lang = "ht" | "fr";
type Slot = "morning" | "noon" | "evening";
type Kind = "daily_rate" | "trending";

const SLOTS: { slot: Slot; kind: Kind; startHour: number }[] = [
  { slot: "morning", kind: "daily_rate", startHour: 8 },
  { slot: "noon", kind: "trending", startHour: 12 },
  { slot: "evening", kind: "trending", startHour: 19 },
];
const WINDOW_MINUTES = 120;
const BUCKET_MINUTES = 10;

const TEXTS: Record<
  Lang,
  {
    rateTitle: string;
    rateBody: (market: string | null, official: string | null) => string;
    trendingTitle: string;
    article: string;
    konbit: string;
  }
> = {
  ht: {
    rateTitle: "To dola jodi a 💵",
    rateBody: (market, official) =>
      [market && `Mache P2P : ${market} goud`, official && `BRH : ${official} goud`].filter(Boolean).join(" · "),
    trendingTitle: "🔥 Sa k ap fèt sou Konbit 509",
    article: "Atik",
    konbit: "Konbit",
  },
  fr: {
    rateTitle: "Le dollar aujourd'hui 💵",
    rateBody: (market, official) =>
      [market && `Marché P2P : ${market} gourdes`, official && `BRH : ${official} gourdes`]
        .filter(Boolean)
        .join(" · "),
    trendingTitle: "🔥 Ça se passe sur Konbit 509",
    article: "Article",
    konbit: "Konbit",
  },
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const shorten = (text: string, max: number) => {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

const formatRate = (value: number | null) =>
  value === null
    ? null
    : value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Date et heure en Haïti (heure d'été comprise).
function haitiNow(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

// Créneau et tranche en cours, ou rien hors des fenêtres.
function currentSlot(hour: number, minute: number) {
  for (const s of SLOTS) {
    const m = (hour - s.startHour) * 60 + minute;
    if (m >= 0 && m < WINDOW_MINUTES) return { ...s, bucket: Math.floor(m / BUCKET_MINUTES) };
  }
  return null;
}

type Message = { to: string; title: string; body: string; data: { path: string } };

async function sendAll(
  admin: ReturnType<typeof createClient>,
  messages: Message[],
): Promise<number> {
  let removed = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100).map((m) => ({
      ...m,
      sound: "default",
      channelId: "default",
      priority: "high",
    }));
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(chunk),
    });
    const result = await response.json().catch(() => null);
    // Téléphones désinstallés ou jetons expirés : on les oublie.
    const tickets: { details?: { error?: string } }[] = result?.data ?? [];
    const dead = tickets
      .map((ticket, j) => (ticket.details?.error === "DeviceNotRegistered" ? chunk[j].to : null))
      .filter((token): token is string => !!token);
    if (dead.length) {
      await admin.from("push_tokens").delete().in("token", dead);
      removed += dead.length;
    }
  }
  return removed;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const input = await req.json().catch(() => ({}));
  const dry = input?.dry === true;

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const now = haitiNow();
  let current = currentSlot(now.hour, now.minute);
  // Essai à blanc : créneau et tranche au choix, rien n'est envoyé.
  if (dry && typeof input.slot === "string") {
    const s = SLOTS.find((x) => x.slot === input.slot);
    if (s) current = { ...s, bucket: Number.isInteger(input.bucket) ? Math.min(11, Math.max(0, input.bucket)) : 0 };
  }
  if (!current) return json(200, { skipped: "outside_window", haiti: now });

  const { slot, kind, bucket } = current;
  const seed = `${now.date}:${slot}`;

  // ─── Contenu ─────────────────────────────────────────────────────────────
  let konbitId: number | null = null;
  let build: (lang: Lang) => { title: string; body: string };
  let path: string;

  if (kind === "daily_rate") {
    const rates = await fetch(RATES_URL)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    const usd = Array.isArray(rates)
      ? (rates as { pairCode: string; marketAskBest?: string | null; officialRate?: string | null }[]).find(
          (r) => r.pairCode === "USD-HTG",
        )
      : undefined;
    const market = formatRate(usd?.marketAskBest ? Number(usd.marketAskBest) : null);
    const official = formatRate(usd?.officialRate ? Number(usd.officialRate) : null);
    if (!market && !official) return json(200, { skipped: "no_rate" });
    build = (lang) => ({ title: TEXTS[lang].rateTitle, body: TEXTS[lang].rateBody(market, official) });
    path = "/rates";
  } else {
    // Même publication pour tout le créneau : celle de la première tranche
    // déjà envoyée, sinon on la choisit maintenant.
    const { data: earlier } = await admin
      .from("push_digests")
      .select("konbit_id")
      .eq("kind", kind)
      .eq("slot_date", now.date)
      .eq("slot", slot)
      .order("bucket")
      .limit(1);
    if (earlier?.length) {
      konbitId = earlier[0].konbit_id as number | null;
    } else {
      const { data: candidates } = await admin.rpc("digest_trending_candidate");
      konbitId = (candidates as { id: number }[] | null)?.[0]?.id ?? null;
      if (!konbitId && !dry) {
        // Rien de neuf : on note le créneau pour ne pas chercher à chaque tranche.
        await admin
          .from("push_digests")
          .insert({ kind, slot_date: now.date, slot, bucket, konbit_id: null, sent_count: 0 });
      }
    }
    if (!konbitId) return json(200, { skipped: "no_post", slot, bucket });
    const { data: posts } = await admin.rpc("digest_post", { post_id: konbitId });
    const post = (posts as
      | { author_name: string; kind: string; title: string | null; article_title: string | null; body: string }[]
      | null)?.[0];
    if (!post) return json(200, { skipped: "post_gone", slot, bucket });
    build = (lang) => {
      const t = TEXTS[lang];
      const headline = post.article_title
        ? `${t.article} : ${post.article_title}`
        : post.kind === "konbit" && post.title
          ? `${t.konbit} : ${post.title}`
          : shorten(post.body, 140);
      return { title: t.trendingTitle, body: `${post.author_name} · ${shorten(headline, 160)}` };
    };
    path = `/konbit/${konbitId}`;
  }

  // ─── Destinataires de la tranche ─────────────────────────────────────────
  const { data: recipients, error } = await admin.rpc("digest_recipients", {
    digest_kind: kind,
    seed,
    bucket,
    about_konbit: konbitId,
  });
  if (error) return json(500, { error: "db_error" });
  const list = (recipients ?? []) as { token: string; language: string }[];

  if (dry) {
    return json(200, {
      dry: true,
      haiti: now,
      slot,
      bucket,
      konbit_id: konbitId,
      recipients: list.length,
      preview: { ht: build("ht"), fr: build("fr") },
      path,
    });
  }

  // Réservation de la tranche : un seul envoi, même si on est appelé deux fois.
  const { error: claimError } = await admin.from("push_digests").insert({
    kind,
    slot_date: now.date,
    slot,
    bucket,
    konbit_id: konbitId,
    sent_count: list.length,
  });
  if (claimError) return json(200, { skipped: "already_sent", slot, bucket });
  if (!list.length) return json(200, { sent: 0, slot, bucket });

  const messages = list.map(({ token, language }) => {
    const { title, body } = build(language === "fr" ? "fr" : "ht");
    return { to: token, title, body, data: { path } };
  });
  const removed = await sendAll(admin, messages);
  return json(200, { sent: messages.length, removed, slot, bucket });
});
