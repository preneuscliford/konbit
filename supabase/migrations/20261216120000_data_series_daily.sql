-- data_series accepte aussi des séries quotidiennes (période « AAAA-MM-JJ »),
-- pour deux nouveaux jeux collectés par la VPS haiti-data :
--   banks : taux affichés par les banques commerciales (BRH), par jour
--           banks.<banque>.buy / .sell, banks.brh.ref
--   dop   : dollar en pesos dominicains (Banque centrale dominicaine), par jour
--           dop.bcrd.buy / .sell
--
-- Garde-fou contre un envoi tronqué : l'ancien seuil fixe (50 lignes) bloquait
-- les premiers jours du jeu « banks » (13 lignes par jour). Il est remplacé
-- par : au moins 10 lignes, et jamais moins de 90 % de ce que le jeu contient
-- déjà (la VPS envoie toujours tout l'historique).

create or replace function public.data_ingest(token text, dataset text, rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
  existing integer;
  incoming integer;
begin
  if not exists (
    select 1 from private.ingest_tokens
    where name = 'haiti-data'
      and sha256 = encode(sha256(convert_to(coalesce(token, ''), 'UTF8')), 'hex')
  ) then
    raise exception 'jeton invalide' using errcode = '42501';
  end if;
  if dataset is null or dataset !~ '^[a-z][a-z0-9_]{1,30}$' or dataset = 'ipc' then
    raise exception 'jeu de données invalide : %', dataset;
  end if;
  if jsonb_typeof(rows) <> 'array' then
    raise exception 'envoi invalide : tableau attendu';
  end if;
  incoming := jsonb_array_length(rows);
  select count(*) into existing from public.data_series d where d.dataset = data_ingest.dataset;
  if incoming < 10 or incoming < existing * 0.9 then
    raise exception 'envoi incomplet : % lignes (déjà % en base)', incoming, existing;
  end if;
  if exists (
    select 1 from jsonb_array_elements(rows) r
    where coalesce(r->>'period', '') !~ '^\d{4}-\d{2}(-\d{2})?$'
  ) then
    raise exception 'période invalide (AAAA-MM ou AAAA-MM-JJ attendu)';
  end if;

  delete from public.data_series d where d.dataset = data_ingest.dataset;
  insert into public.data_series (dataset, series, period, value, status)
  select data_ingest.dataset, r->>'series',
         case when length(r->>'period') = 7 then to_date(r->>'period', 'YYYY-MM')
              else to_date(r->>'period', 'YYYY-MM-DD') end,
         (r->>'value')::numeric, r->>'status'
  from jsonb_array_elements(rows) r;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.data_ingest(text, text, jsonb) from public;
grant execute on function public.data_ingest(text, text, jsonb) to anon;
