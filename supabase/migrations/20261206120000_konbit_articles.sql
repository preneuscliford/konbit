-- Atik : un texte long (titre, couverture, blocs) attaché à un post ordinaire.
--
-- Le post reste une discussion (kind = 'discussion') dont le texte (280
-- caractères max) sert de résumé : l'app mobile déjà publiée l'affiche comme
-- n'importe quel message, sans rien à changer. Le site web, lui, montre la
-- carte « Li plis » et la page de lecture /atik/<slug>-<id>.
--
-- J'aime, réponses, partages, notifications, signalements et masquage
-- automatique après 3 signalements passent par le post : rien à refaire ici.
-- Si le post est masqué ou supprimé, l'article l'est aussi.
--
-- Blocs (jsonb, tableau) :
--   { "type": "p",   "text": "…" }          paragraphe
--   { "type": "h2",  "text": "…" }          sous-titre
--   { "type": "ul",  "items": ["…", "…"] }  liste à points
--   { "type": "img", "path": "<uid>/….jpg", "width": 1280, "height": 960,
--     "caption": "…" (facultatif) }
-- Le site les affiche comme du texte, jamais comme du HTML.

-- ─── Validation des blocs ──────────────────────────────────────────────────

create function private.article_blocks_valid(blocks jsonb, owner uuid)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  b jsonb;
  item jsonb;
  total integer := 0;
  images integer := 0;
begin
  if jsonb_typeof(blocks) <> 'array'
     or jsonb_array_length(blocks) not between 1 and 300 then
    return false;
  end if;

  for b in select value from jsonb_array_elements(blocks) loop
    if jsonb_typeof(b) <> 'object' then
      return false;
    end if;

    case b->>'type'
      when 'p', 'h2' then
        if jsonb_typeof(b->'text') <> 'string'
           or char_length(btrim(b->>'text')) not between 1 and
              (case when b->>'type' = 'h2' then 120 else 5000 end) then
          return false;
        end if;
        total := total + char_length(b->>'text');

      when 'ul' then
        if jsonb_typeof(b->'items') <> 'array'
           or jsonb_array_length(b->'items') not between 1 and 30 then
          return false;
        end if;
        for item in select value from jsonb_array_elements(b->'items') loop
          if jsonb_typeof(item) <> 'string'
             or char_length(btrim(item #>> '{}')) not between 1 and 500 then
            return false;
          end if;
          total := total + char_length(item #>> '{}');
        end loop;

      when 'img' then
        images := images + 1;
        -- Seulement des photos envoyées par l'auteur, dans son dossier.
        if jsonb_typeof(b->'path') <> 'string'
           or (b->>'path') !~ ('^' || owner::text || '/[A-Za-z0-9._-]{1,100}$')
           or jsonb_typeof(b->'width') <> 'number'
           or jsonb_typeof(b->'height') <> 'number'
           or (b ? 'caption' and (jsonb_typeof(b->'caption') <> 'string'
                                  or char_length(b->>'caption') > 200)) then
          return false;
        end if;

      else
        return false;
    end case;
  end loop;

  return total between 1 and 20000 and images <= 8;
end;
$$;

-- Nombre de mots (paragraphes, sous-titres, listes), pour le temps de lecture.
create function private.article_word_count(blocks jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(cardinality(regexp_split_to_array(btrim(t), '\s+'))), 0)::integer
  from (
    select b->>'text' as t
    from jsonb_array_elements(blocks) b
    where b->>'type' in ('p', 'h2')
    union all
    select i #>> '{}'
    from jsonb_array_elements(blocks) b,
         jsonb_array_elements(b->'items') i
    where b->>'type' = 'ul'
  ) words
  where btrim(t) <> '';
$$;

-- ─── Table ─────────────────────────────────────────────────────────────────

create table public.konbit_articles (
  konbit_id bigint primary key references public.konbits (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Partie lisible de l'adresse (/atik/<slug>-<id>) ; l'id suffit à trouver
  -- l'article, le slug ne change jamais pour garder les liens partagés.
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 1 and 80),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  -- Image de couverture { path, width, height }, facultative.
  cover jsonb check (
    cover is null or (
      jsonb_typeof(cover) = 'object'
      and jsonb_typeof(cover->'path') = 'string'
      and jsonb_typeof(cover->'width') = 'number'
      and jsonb_typeof(cover->'height') = 'number'
    )
  ),
  blocks jsonb not null,
  word_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint konbit_articles_blocks_check check (private.article_blocks_valid(blocks, author_id)),
  constraint konbit_articles_cover_owner check (
    cover is null or (cover->>'path') ~ ('^' || author_id::text || '/[A-Za-z0-9._-]{1,100}$')
  )
);

create index konbit_articles_author_idx on public.konbit_articles (author_id);

-- Mots recomptés à chaque écriture ; date de modification mise à jour
-- seulement quand le contenu change.
create function private.konbit_articles_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.word_count := private.article_word_count(new.blocks);
  if tg_op = 'UPDATE' then
    if (new.title, new.cover, new.blocks) is distinct from (old.title, old.cover, old.blocks) then
      new.updated_at := now();
    else
      new.updated_at := old.updated_at;
    end if;
  else
    new.created_at := now();
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger konbit_articles_before_write
  before insert or update on public.konbit_articles
  for each row execute function private.konbit_articles_before_write();

-- ─── Droits ────────────────────────────────────────────────────────────────

alter table public.konbit_articles enable row level security;

-- Visible si le post l'est (les règles de konbits s'appliquent dans la
-- sous-requête : masqué = visible seulement pour l'auteur et la modération).
create policy "Atik visibles avec leur post" on public.konbit_articles
  for select using (exists (select 1 from public.konbits k where k.id = konbit_id));

-- Seul l'auteur d'un message simple (pas un repost, pas un konbit) peut y
-- attacher un article.
create policy "L'auteur attache un atik a son post" on public.konbit_articles
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.konbits k
      where k.id = konbit_id
        and k.author_id = (select auth.uid())
        and k.kind = 'discussion'
        and k.repost_of is null
        and k.business_id is null
        and k.status = 'visible'
    )
  );

create policy "Compte non restreint (publier)" on public.konbit_articles
  as restrictive for insert to authenticated with check (private.can_post());

-- Modifier : l'auteur, tant que le post n'a pas été masqué ou retiré.
create policy "L'auteur modifie son atik" on public.konbit_articles
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.konbits k
      where k.id = konbit_id and k.status = 'visible'
    )
  );

create policy "Compte non restreint (modifier)" on public.konbit_articles
  as restrictive for update to authenticated using (private.can_post());

revoke all on public.konbit_articles from anon, authenticated;
grant select on public.konbit_articles to anon, authenticated;
grant insert (konbit_id, slug, title, cover, blocks) on public.konbit_articles to authenticated;
grant update (title, cover, blocks) on public.konbit_articles to authenticated;
-- Pas de suppression directe : on supprime le post, l'article suit.

-- ─── Publier en une fois ───────────────────────────────────────────────────
-- Le post (résumé) et l'article dans la même transaction : si l'article est
-- refusé, le post n'est pas créé non plus. Security invoker : mêmes règles
-- (RLS, droits, anti-spam) que deux insertions faites par l'utilisateur.

create function public.publish_article(
  summary text,
  commune text,
  article_slug text,
  article_title text,
  article_cover jsonb,
  article_blocks jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_id bigint;
begin
  insert into public.konbits (kind, body, commune_slug, media)
  values ('discussion', summary, commune, '[]'::jsonb)
  returning id into new_id;

  insert into public.konbit_articles (konbit_id, slug, title, cover, blocks)
  values (new_id, article_slug, article_title, article_cover, article_blocks);

  return new_id;
end;
$$;

revoke execute on function public.publish_article(text, text, text, text, jsonb, jsonb) from public, anon;
grant execute on function public.publish_article(text, text, text, text, jsonb, jsonb) to authenticated;

-- La contrainte et le déclencheur s'exécutent avec les droits de la personne
-- qui écrit : les deux fonctions de calcul (sans effet de bord) lui restent
-- ouvertes.
revoke execute on function private.article_blocks_valid(jsonb, uuid), private.article_word_count(jsonb),
  private.konbit_articles_before_write() from public, anon;
grant execute on function private.article_blocks_valid(jsonb, uuid), private.article_word_count(jsonb)
  to authenticated;
