-- ════════════════════════════════════════════════════════════════════
--  LALZIN — Groove Knobs Connect (app de bureau)
--  À exécuter dans Supabase → SQL Editor → New query → Run.
--  Idempotent : peut être relancé sans risque.
--
--  Pas de compte ni de session. Quatre petites tables :
--   - connect_emails       : une ligne par adresse vérifiée UNE fois
--                            dans l'app (upsert) ;
--   - connect_blocked      : jetons bloqués (empreinte seulement) ;
--   - connect_token_counts : quotas de téléchargement par jeton, une
--                            ligne par heure × jeton × plugin, purgée
--                            après 2 jours ;
--   - connect_counts       : compteurs anonymes agrégés, une ligne par
--                            jour × plugin × OS × type × version.
--  Aucune ligne par événement ni par requête refusée.
--
--  RLS activée, AUCUNE policy publique : seules les requêtes faites
--  côté serveur avec la clé service_role y accèdent.
-- ════════════════════════════════════════════════════════════════════

-- ── Nettoyage de la première version de ce fichier (comptes, codes,
--    appareils, un événement par ligne) : plus utilisée. ──────────────
drop function if exists public.purge_old_connect_data();
drop table if exists public.connect_events   cascade;
drop table if exists public.connect_codes    cascade;
drop table if exists public.connect_devices  cascade;
drop table if exists public.connect_accounts cascade;
create extension if not exists citext;

-- ── Adresses vérifiées (une fois, dans l'app) ───────────────────────
create table if not exists public.connect_emails (
  email        citext primary key check (char_length(email) <= 254),
  verified_at  timestamptz not null default now(),
  lang         text not null default 'fr' check (lang in ('fr', 'en')),
  newsletter   boolean not null default false
);

-- ── Jetons bloqués (onglet Connect de /admin) ───────────────────────
-- token_hash = empreinte de l'adresse portée par le jeton (22 caractères) :
-- bloquer une adresse bloque tous ses jetons.
create table if not exists public.connect_blocked (
  token_hash  text primary key check (char_length(token_hash) = 22),
  note        text check (char_length(note) <= 120),
  created_at  timestamptz not null default now()
);

-- ── Quotas de téléchargement par jeton ──────────────────────────────
create table if not exists public.connect_token_counts (
  token_hash  text        not null,
  slug        text        not null,
  hour_start  timestamptz not null,
  count       integer     not null default 0,
  primary key (token_hash, slug, hour_start)
);
create index if not exists connect_token_counts_hour_idx on public.connect_token_counts (hour_start);
create index if not exists connect_token_counts_token_hour_idx on public.connect_token_counts (token_hash, hour_start);

-- ── Compteurs ───────────────────────────────────────────────────────
--   day        : jour UTC
--   slug       : plugin, « suite » ou « connect » (l'app elle-même)
--   kind       : update_installed | install_installed | uninstalled
--                (signalés par l'app) ; download_install | download_update
--                (téléchargements servis par /api/connect/download et
--                /api/connect/app)
--   to_version : version installée, téléchargée ou retirée (uninstalled) ;
--                '' si inconnue
create table if not exists public.connect_counts (
  day         date    not null,
  slug        text    not null check (char_length(slug) between 1 and 60),
  os          text    not null check (os in ('macos', 'windows')),
  kind        text    not null check (kind in ('update_installed', 'install_installed', 'uninstalled',
                                               'download_install', 'download_update')),
  to_version  text    not null default '' check (char_length(to_version) <= 20),
  count       integer not null default 0,
  primary key (day, slug, os, kind, to_version)
);

alter table public.connect_counts       enable row level security;
alter table public.connect_emails       enable row level security;
alter table public.connect_blocked      enable row level security;
alter table public.connect_token_counts enable row level security;
-- (Volontairement aucune policy : tout accès passe par la clé service_role,
--  qui contourne la RLS. Les clés anon/publishable ne voient rien.)

-- ── +1 en un seul upsert ────────────────────────────────────────────
create or replace function public.connect_count(
  p_slug text,
  p_os text,
  p_kind text,
  p_to_version text
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.connect_counts as c (day, slug, os, kind, to_version, count)
  values ((now() at time zone 'utc')::date, p_slug, p_os, p_kind, coalesce(p_to_version, ''), 1)
  on conflict (day, slug, os, kind, to_version)
  do update set count = c.count + 1;
$$;

-- Appelable uniquement par le serveur (clé service_role).
revoke all on function public.connect_count(text, text, text, text) from public, anon, authenticated;
grant execute on function public.connect_count(text, text, text, text) to service_role;

-- ── Un téléchargement via l'app : contrôle + comptage en un appel ───
-- Renvoie 'blocked', 'plugin_day' (p_max_plugin_day atteint pour ce
-- plugin aujourd'hui, UTC), 'hour' (p_max_hour atteint cette heure, tous
-- plugins) ou 'ok'. Un refus n'écrit rien ; 'ok' fait +1 sur le compteur
-- du jeton et sur connect_counts. Les lignes de quota de plus de 2 jours
-- sont purgées au passage (de temps en temps).
create or replace function public.connect_download(
  p_token_hash text,
  p_slug text,
  p_os text,
  p_kind text,
  p_version text,
  p_max_plugin_day integer,
  p_max_hour integer
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hour timestamptz := date_trunc('hour', now());
  v_day  timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_n    integer;
begin
  if exists (select 1 from public.connect_blocked where token_hash = p_token_hash) then
    return 'blocked';
  end if;

  select coalesce(sum(count), 0) into v_n from public.connect_token_counts
   where token_hash = p_token_hash and slug = p_slug and hour_start >= v_day;
  if v_n >= p_max_plugin_day then
    return 'plugin_day';
  end if;

  select coalesce(sum(count), 0) into v_n from public.connect_token_counts
   where token_hash = p_token_hash and hour_start = v_hour;
  if v_n >= p_max_hour then
    return 'hour';
  end if;

  insert into public.connect_token_counts as t (token_hash, slug, hour_start, count)
  values (p_token_hash, p_slug, v_hour, 1)
  on conflict (token_hash, slug, hour_start) do update set count = t.count + 1;

  perform public.connect_count(p_slug, p_os, p_kind, p_version);

  if random() < 0.02 then
    delete from public.connect_token_counts where hour_start < now() - interval '2 days';
  end if;
  return 'ok';
end;
$$;

revoke all on function public.connect_download(text, text, text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.connect_download(text, text, text, text, text, integer, integer) to service_role;

