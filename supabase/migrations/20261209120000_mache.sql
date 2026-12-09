-- ---------------------------------------------------------------------------
-- Mache : les articles du katalòg deviennent des « offres » de marketplace
-- (style Fiverr), consultables par catégorie, commune et recherche.
--
-- * Tout membre peut vendre : la fiche business sert de « profil vendeur ».
--   seller_kind = 'person' (endepandan) ou 'business' (biznis).
-- * Une offre a sa propre catégorie (slug kreyòl, utilisé dans les adresses
--   /mache/<kategori>/<komin>), une unité de prix (fiks, apati, pa èdtan…),
--   une zone (nan zòn nan, deplase, a distans, livrezon), un délai et des
--   disponibilités en texte libre.
-- * Pas de paiement dans Konbit 509 : contact direct (WhatsApp, appel).
--
-- Additif : l'app mobile 1.2.0 continue de fonctionner (valeurs par défaut).
-- ---------------------------------------------------------------------------

-- ─── Profil vendeur ────────────────────────────────────────────────────────
alter table public.businesses
  add column seller_kind text not null default 'business'
    check (seller_kind in ('person', 'business'));

grant insert (seller_kind), update (seller_kind) on public.businesses to authenticated;

-- ─── Offres ────────────────────────────────────────────────────────────────
alter table public.business_items
  add column category text not null default 'lot' check (category in (
    'reparasyon', 'konstriksyon', 'menaj', 'bote', 'mod', 'manje', 'evenman',
    'fomasyon', 'teknoloji', 'dijital', 'ekriti', 'transpo', 'sante',
    'biznis', 'komes', 'agrikilti', 'lot'
  )),
  -- fixed : pri total ; from : « apati » ; hour/day/month : tarif ; unit : pa pyès.
  add column price_unit text not null default 'fixed'
    check (price_unit in ('fixed', 'from', 'hour', 'day', 'month', 'unit')),
  -- local : nan komin vandè a ; travel : vandè a deplase ; remote : a distans ;
  -- delivery : livrezon.
  add column area text not null default 'local'
    check (area in ('local', 'travel', 'remote', 'delivery')),
  -- Délai habituel (jours) ; vide : pa presize.
  add column delivery_days smallint check (delivery_days is null or delivery_days between 0 and 90),
  -- « Lendi–Samdi, 8è–5è », « Wikenn sèlman »…
  add column availability text
    check (availability is null or char_length(btrim(availability)) between 1 and 120);

-- Une offre se décrit plus longuement qu'un article de katalòg.
alter table public.business_items drop constraint if exists business_items_description_check;
alter table public.business_items
  add constraint business_items_description_check
    check (description is null or char_length(description) <= 1500);

-- Recherche simple : minuscules, sans accents (« Kwafè » = « kwafe »).
-- translate() est immuable, donc utilisable dans une colonne générée.
alter table public.business_items
  add column search_text text generated always as (
    translate(
      lower(name || ' ' || coalesce(description, '')),
      'àáâäãèéêëìíîïòóôöõùúûüçñ',
      'aaaaaeeeeiiiiooooouuuucn'
    )
  ) stored;

-- Catégorie de départ des articles existants, d'après celle de leur fiche.
update public.business_items i
set category = case b.category
  when 'food' then 'manje'
  when 'retail' then 'komes'
  when 'beauty' then 'bote'
  when 'health' then 'sante'
  when 'education' then 'fomasyon'
  when 'construction' then 'konstriksyon'
  when 'transport' then 'transpo'
  when 'tech' then 'teknoloji'
  when 'crafts' then 'mod'
  when 'agriculture' then 'agrikilti'
  when 'services' then 'biznis'
  else 'lot'
end
from public.businesses b
where b.id = i.business_id;

create index business_items_category_idx
  on public.business_items (category, created_at desc) where status = 'visible';

grant insert (category, price_unit, area, delivery_days, availability),
      update (category, price_unit, area, delivery_days, availability)
  on public.business_items to authenticated;
