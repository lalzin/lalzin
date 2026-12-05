-- ════════════════════════════════════════════════════════════════════
--  LALZIN — journal de sécurité de l'admin
--  À exécuter dans Supabase → SQL Editor → New query → Run.
--  Sert à compter les échecs de connexion (verrouillage anti brute force)
--  et garde une trace des connexions, envois R2 et publications.
--  RLS activée, aucune policy : accès serveur uniquement (service_role).
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.admin_events (
  id          bigint generated always as identity primary key,
  kind        text not null check (kind in ('login_ok', 'login_fail', 'lockout', 'upload', 'publish', 'newsletter')),
  ip_hash     text,
  detail      jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists admin_events_kind_created_idx
  on public.admin_events (kind, created_at desc);
create index if not exists admin_events_ip_created_idx
  on public.admin_events (ip_hash, created_at desc);

alter table public.admin_events enable row level security;

-- Mise à jour (newsletter) : si la table existait déjà, élargit la liste des types.
alter table public.admin_events drop constraint if exists admin_events_kind_check;
alter table public.admin_events add constraint admin_events_kind_check
  check (kind in ('login_ok', 'login_fail', 'lockout', 'upload', 'publish', 'newsletter'));
