-- Séries statistiques publiques haïtiennes (hors IPC, qui garde ipc_series),
-- pour les pages de konbit509.app et la future API.
--
-- Collectées et contrôlées chaque jour sur la VPS haiti-data, puis envoyées
-- par la fonction data_ingest (même jeton que ipc_ingest). Seules les
-- valeurs publiables arrivent ; les anomalies restent sur la VPS.
--
-- Jeu « remit » (BRH, transferts sans contrepartie via les maisons de
-- transfert, en dollars américains, par mois) :
--   remit.in.total, remit.in.count, remit.in.country.<pays>   (reçus)
--   remit.out.total, remit.out.count, remit.out.country.<pays> (expédiés)

create table public.data_series (
  dataset text not null,
  series text not null,
  period date not null,           -- premier jour du mois
  value numeric not null,
  status text not null check (status in ('ok', 'revised', 'majority', 'override')),
  updated_at timestamptz not null default now(),
  primary key (series, period),
  check (series like dataset || '.%')
);

create index data_series_dataset on public.data_series (dataset, period);

alter table public.data_series enable row level security;
create policy "Lecture publique" on public.data_series for select to anon, authenticated using (true);
revoke all on public.data_series from anon, authenticated;
grant select on public.data_series to anon, authenticated;

-- rows : [{"series": "remit.in.total", "period": "2026-10", "value": 438590964.1, "status": "ok"}, …]
-- Remplace tout le contenu du jeu de données (la VPS l'envoie chaque fois en entier).
create function public.data_ingest(token text, dataset text, rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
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
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) < 50 then
    raise exception 'envoi incomplet : % lignes', coalesce(jsonb_array_length(rows), 0);
  end if;

  delete from public.data_series d where d.dataset = data_ingest.dataset;
  insert into public.data_series (dataset, series, period, value, status)
  select data_ingest.dataset, r->>'series', to_date(r->>'period', 'YYYY-MM'), (r->>'value')::numeric, r->>'status'
  from jsonb_array_elements(rows) r;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.data_ingest(text, text, jsonb) from public;
grant execute on function public.data_ingest(text, text, jsonb) to anon;
