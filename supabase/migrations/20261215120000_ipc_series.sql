-- Inflation en Haïti (indice des prix à la consommation de l'IHSI), pour la
-- page /enflasyon.
--
-- Les chiffres sont collectés et contrôlés chaque jour sur la VPS
-- haiti-data (page IPC + bulletins PDF « Le Coin de l'IPC » de l'IHSI), puis
-- envoyés ici par la fonction ipc_ingest. Seules les valeurs publiables
-- arrivent (sources concordantes, révision ≤ 1 pt ou majorité des
-- bulletins) ; les conflits restent sur la VPS.
--
-- Séries : ipc.index.global, ipc.yoy.{global,local,imported},
-- ipc.index.region.<r>, ipc.mom.region.<r>, ipc.yoy.region.<r>
-- (r = aire-metropolitaine, reste-ouest, nord, sud, transversale).

create table public.ipc_series (
  series text not null,
  period date not null,           -- premier jour du mois
  value numeric(8, 2) not null,
  status text not null check (status in ('ok', 'revised', 'majority', 'override')),
  updated_at timestamptz not null default now(),
  primary key (series, period)
);

alter table public.ipc_series enable row level security;
create policy "Lecture publique" on public.ipc_series for select to anon, authenticated using (true);
revoke all on public.ipc_series from anon, authenticated;
grant select on public.ipc_series to anon, authenticated;

-- ─── Écriture depuis la VPS ────────────────────────────────────────────────
-- Pas de clé service_role hors de Supabase : la VPS appelle ipc_ingest avec
-- la clé publique et un jeton secret dont seule l'empreinte SHA-256 est ici.
-- La fonction ne peut écrire que dans ipc_series.

create table private.ingest_tokens (
  name text primary key,
  sha256 text not null
);
revoke all on private.ingest_tokens from public, anon, authenticated;

insert into private.ingest_tokens (name, sha256)
values ('haiti-data', '6ca8770d4bcfa09f371f62baf3c05f3f60d4539903e0c0b9503ef6b640439a6b');

-- rows : [{"series": "...", "period": "2026-10", "value": 16.2, "status": "ok"}, …]
-- Remplace tout le contenu (la VPS envoie chaque fois l'ensemble des séries).
create function public.ipc_ingest(token text, rows jsonb)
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
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) < 100 then
    raise exception 'envoi incomplet : % lignes', coalesce(jsonb_array_length(rows), 0);
  end if;

  delete from public.ipc_series where true;
  insert into public.ipc_series (series, period, value, status)
  select r->>'series', to_date(r->>'period', 'YYYY-MM'), (r->>'value')::numeric, r->>'status'
  from jsonb_array_elements(rows) r;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.ipc_ingest(text, jsonb) from public;
grant execute on function public.ipc_ingest(text, jsonb) to anon;
