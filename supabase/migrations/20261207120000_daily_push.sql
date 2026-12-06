-- Notifications du jour (push seulement, pas dans la liste des notifications) :
--   · gourde, entre 8h et 10h (heure d'Haïti) : marché P2P puis taux BRH ;
--   · publication la plus populaire des dernières 24 h, entre 12h et 14h, puis
--     entre 19h et 21h.
-- Au plus 3 par jour et par personne, chacune désactivable dans le compte.
--
-- Étalées : chaque personne a son moment, tiré au hasard dans la fenêtre de
-- 2 heures (12 tranches de 10 minutes ; le tirage change chaque jour). Pas
-- de publication du moment pour qui a ouvert l'app dans les 3 dernières
-- heures : il la voit déjà. La gourde, elle, part quand même.
--
-- La fonction Edge daily-push est appelée toutes les 10 minutes par pg_cron.
-- Elle regarde elle-même l'heure en Haïti (heure d'été comprise) et ne fait
-- rien hors des fenêtres. Chaque tranche est « réservée » dans push_digests
-- avant l'envoi : un appel répété, ou lancé par quelqu'un d'autre, ne peut
-- rien envoyer de plus.
--
-- Pas de ligne dans public.notifications : les versions de l'app déjà
-- installées afficheraient mal ces nouveaux types dans la liste. Le push
-- ouvre /konbit/<id> ou /rates, deux écrans que toutes les versions ont.

-- ─── Préférences ───────────────────────────────────────────────────────────
-- Pas de ligne = tout activé.

create table public.notification_prefs (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  trending boolean not null default true,
  daily_rate boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_prefs enable row level security;

create policy "Ses propres préférences" on public.notification_prefs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Créer ses préférences" on public.notification_prefs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Modifier ses préférences" on public.notification_prefs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.notification_prefs from anon, authenticated;
grant select on public.notification_prefs to authenticated;
grant insert (user_id, trending, daily_rate) on public.notification_prefs to authenticated;
grant update (trending, daily_rate) on public.notification_prefs to authenticated;

create trigger notification_prefs_touch
  before update on public.notification_prefs
  for each row execute function private.touch_updated_at();

-- ─── Dernière utilisation de l'app ─────────────────────────────────────────
-- Mise à jour par l'app quand elle passe au premier plan (au plus une
-- écriture toutes les 5 minutes). Sert seulement à ne pas déranger quelqu'un
-- qui est déjà dans l'app.

create table public.user_activity (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

alter table public.user_activity enable row level security;
revoke all on public.user_activity from anon, authenticated;

create function public.touch_activity()
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.user_activity (user_id, last_seen_at)
  select auth.uid(), now()
  where auth.uid() is not null
  on conflict (user_id) do update
    set last_seen_at = now()
    where public.user_activity.last_seen_at < now() - interval '5 minutes';
$$;

revoke execute on function public.touch_activity() from public, anon;
grant execute on function public.touch_activity() to authenticated;

-- ─── Journal des envois ────────────────────────────────────────────────────
-- Une ligne par tranche de 10 minutes envoyée. Lu et écrit seulement par la
-- fonction Edge (clé service).

create table public.push_digests (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('trending', 'daily_rate')),
  slot_date date not null,
  slot text not null check (slot in ('morning', 'noon', 'evening')),
  bucket smallint not null check (bucket between 0 and 11),
  konbit_id bigint references public.konbits (id) on delete set null,
  sent_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, slot_date, slot, bucket)
);

create index push_digests_konbit_idx on public.push_digests (konbit_id) where konbit_id is not null;

alter table public.push_digests enable row level security;
revoke all on public.push_digests from anon, authenticated;

-- ─── Publication du moment ─────────────────────────────────────────────────
-- Choisie une fois par créneau (première tranche), puis la même pour tous.
-- Dernières 24 h, visible, pas un repost ; jamais deux fois la même.
-- Score : J'aime + 2 × réponses + participants + reposts.

create function public.digest_trending_candidate()
returns table (
  id bigint,
  author_id uuid,
  author_name text,
  kind text,
  title text,
  article_title text,
  body text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    k.id,
    k.author_id,
    coalesce(nullif(p.display_name, ''), p.pseudo, 'Konbit 509'),
    k.kind,
    k.title,
    a.title,
    k.body
  from public.konbits k
  join public.profiles p on p.id = k.author_id
  left join public.konbit_articles a on a.konbit_id = k.id
  where k.status = 'visible'
    and k.repost_of is null
    and k.business_id is null
    and k.created_at > now() - interval '24 hours'
    and p.suspended_at is null
    and not exists (select 1 from public.push_digests d where d.konbit_id = k.id)
  order by
    k.like_count + 2 * k.reply_count + k.participant_count + coalesce(k.repost_count, 0) desc,
    (a.konbit_id is not null) desc,
    k.created_at desc
  limit 1;
$$;

-- Texte d'une publication pour la notification (encore visible).
create function public.digest_post(post_id bigint)
returns table (author_name text, kind text, title text, article_title text, body text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(nullif(p.display_name, ''), p.pseudo, 'Konbit 509'),
    k.kind,
    k.title,
    a.title,
    k.body
  from public.konbits k
  join public.profiles p on p.id = k.author_id
  left join public.konbit_articles a on a.konbit_id = k.id
  where k.id = post_id and k.status = 'visible';
$$;

-- Téléphones de la tranche : chaque compte tombe dans une des 12 tranches
-- selon (compte, jour, créneau), donc à un moment différent chaque jour.
-- Publication du moment : pas son auteur, ni ceux qui ont déjà eu une
-- notification pour elle (abonnés de l'auteur), ni ceux qui sont dans l'app.
create function public.digest_recipients(
  digest_kind text,
  seed text,
  bucket integer,
  about_konbit bigint default null
)
returns table (token text, language text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.token, t.language
  from public.push_tokens t
  join public.profiles p on p.id = t.user_id
  left join public.notification_prefs n on n.user_id = t.user_id
  left join public.user_activity a on a.user_id = t.user_id
  where p.suspended_at is null
    and mod(abs(hashtext(t.user_id::text || seed)), 12) = bucket
    and case digest_kind
          when 'daily_rate' then coalesce(n.daily_rate, true)
          when 'trending' then
            coalesce(n.trending, true)
            and coalesce(a.last_seen_at < now() - interval '3 hours', true)
          else false
        end
    and (
      about_konbit is null
      or (
        t.user_id <> (select k.author_id from public.konbits k where k.id = about_konbit)
        and not exists (
          select 1 from public.notifications x
          where x.recipient_id = t.user_id and x.konbit_id = about_konbit
        )
      )
    );
$$;

revoke execute on function public.digest_trending_candidate(), public.digest_post(bigint),
  public.digest_recipients(text, text, integer, bigint) from public, anon, authenticated;
grant execute on function public.digest_trending_candidate(), public.digest_post(bigint),
  public.digest_recipients(text, text, integer, bigint) to service_role;

-- ─── Toutes les 10 minutes ─────────────────────────────────────────────────

create extension if not exists pg_cron;

select cron.schedule(
  'konbit-daily-push',
  '*/10 * * * *',
  $cron$
    select net.http_post(
      url := 'https://wnwyohyfjofdegyvjkfb.supabase.co/functions/v1/daily-push',
      body := '{}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb,
      timeout_milliseconds := 20000
    );
  $cron$
);
