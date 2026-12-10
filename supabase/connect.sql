-- ════════════════════════════════════════════════════════════════════
--  LALZIN — Groove Knobs Connect (app de bureau)
--  À exécuter dans Supabase → SQL Editor → New query → Run.
--  Idempotent : peut être relancé sans risque.
--  Prérequis : supabase/plugins.sql (table plugin_downloads, citext).
--  RLS activée, AUCUNE policy publique : seules les requêtes faites
--  côté serveur avec la clé service_role accèdent à ces tables.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists citext;

-- ── Comptes (un par email, créé à la première validation d'un code) ──
create table if not exists public.connect_accounts (
  id            uuid primary key default gen_random_uuid(),
  email         citext not null unique,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);

-- ── Appareils (un par connexion de l'app) ───────────────────────────
-- Pour couper l'accès d'un appareil : update connect_devices set revoked = true where id = '…';
create table if not exists public.connect_devices (
  id            uuid primary key default gen_random_uuid(),
  account_id    uuid not null references public.connect_accounts (id) on delete cascade,
  os            text not null check (os in ('macos', 'windows')),
  name          text check (char_length(name) <= 60),
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz,
  revoked       boolean not null default false
);

create index if not exists connect_devices_account_idx
  on public.connect_devices (account_id);

-- ── Codes de connexion à 6 chiffres (empreinte HMAC, jamais en clair) ─
create table if not exists public.connect_codes (
  id          uuid primary key default gen_random_uuid(),
  email       citext not null,
  code_hash   text not null,
  attempts    integer not null default 0,
  lang        text not null default 'fr' check (lang in ('fr', 'en')),
  ip_hash     text,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);

-- Index servant les quotas (par IP hachée, par email) et la validation
create index if not exists connect_codes_email_created_idx
  on public.connect_codes (email, created_at desc);
create index if not exists connect_codes_ip_created_idx
  on public.connect_codes (ip_hash, created_at desc);

-- ── Événements envoyés par l'app (mises à jour installées, etc.) ────
-- install_id : uuid anonyme tiré par l'app. device_id : renseigné si
-- l'app a envoyé un jeton valide (pas de clé étrangère : un appareil
-- purgé ne doit pas faire échouer l'enregistrement).
create table if not exists public.connect_events (
  id            uuid primary key default gen_random_uuid(),
  install_id    uuid not null,
  device_id     uuid,
  slug          text not null,
  from_version  text,
  to_version    text,
  os            text not null check (os in ('macos', 'windows')),
  kind          text not null check (kind in ('update_installed', 'install_installed', 'uninstalled', 'app_opened')),
  ip_hash       text,
  created_at    timestamptz not null default now()
);

create index if not exists connect_events_created_idx
  on public.connect_events (created_at desc);
create index if not exists connect_events_install_created_idx
  on public.connect_events (install_id, created_at desc);
create index if not exists connect_events_ip_created_idx
  on public.connect_events (ip_hash, created_at desc);
create index if not exists connect_events_slug_kind_idx
  on public.connect_events (slug, kind);

-- ── Téléchargements : d'où ils viennent ─────────────────────────────
-- Colonnes facultatives : les lignes existantes restent à null (= site).
--   source       : 'connect' (via l'app) ou 'site' (null pour l'existant)
--   kind         : 'install' ou 'update' (téléchargements via Connect)
--   from_version : version installée avant une mise à jour
alter table public.plugin_downloads add column if not exists source text;
alter table public.plugin_downloads add column if not exists kind text;
alter table public.plugin_downloads add column if not exists from_version text;

create index if not exists plugin_downloads_source_created_idx
  on public.plugin_downloads (source, created_at desc);

-- ── Sécurité ────────────────────────────────────────────────────────
alter table public.connect_accounts enable row level security;
alter table public.connect_devices  enable row level security;
alter table public.connect_codes    enable row level security;
alter table public.connect_events   enable row level security;

-- (Volontairement aucune policy : tout accès passe par la clé service_role,
--  qui contourne la RLS. Les clés anon/publishable ne voient rien.)

-- ── RGPD : purge ────────────────────────────────────────────────────
-- Codes : 1 jour. Événements : 24 mois. Comptes inactifs depuis 24 mois
-- (et leurs appareils, par cascade).
-- À lancer à la main de temps en temps, ou via un cron Supabase :
--   select cron.schedule('purge-connect', '15 4 1 * *', $$select public.purge_old_connect_data()$$);
create or replace function public.purge_old_connect_data()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.connect_codes    where created_at < now() - interval '1 day';
  delete from public.connect_events   where created_at < now() - interval '24 months';
  delete from public.connect_accounts where coalesce(last_seen_at, created_at) < now() - interval '24 months';
$$;
