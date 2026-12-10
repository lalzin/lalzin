/**
 * ════════════════════════════════════════════════════════════════════
 *  GROOVE KNOBS CONNECT — données côté serveur
 * ════════════════════════════════════════════════════════════════════
 *  Connect est l'app de bureau (JUCE) qui installe, met à jour et retire
 *  les plugins Groove Knobs. Ce module regroupe :
 *   - ses réglages, éditables dans /admin → onglet Connect (table
 *     site_content, ligne « connect ») : version de l'app, fichiers
 *     d'installation dans R2, notes de version des plugins ;
 *   - le catalogue lu par l'app (/api/connect/catalog) ;
 *   - les comptes, appareils, codes et événements (supabase/connect.sql).
 *
 *  Tables : RLS activée, aucune policy publique : seule la clé
 *  service_role utilisée ici y accède. Quotas comptés en base, comme
 *  pour les demandes de plugins (fiables sur Vercel).
 * ════════════════════════════════════════════════════════════════════
 */
import { unstable_noStore as noStore } from 'next/cache';
import type { Lang } from './content';
import { availableOS, isOSAvailable, type OS, type Plugin } from './plugins';
import { getPlugins } from './pluginConfig';
import { supabaseServer } from './supabase';

/* ------------------------------------------------------------ TABLES */
export const ACCOUNTS_TABLE = 'connect_accounts';
export const DEVICES_TABLE = 'connect_devices';
export const CODES_TABLE = 'connect_codes';
export const EVENTS_TABLE = 'connect_events';
const DOWNLOADS_TABLE = 'plugin_downloads';

/** Slug réservé à l'app elle-même (téléchargements et événements). */
export const CONNECT_SLUG = 'connect';

/** Domaine écrit en toutes lettres, comme dans /plugins/versions.json. */
export const SITE_BASE = 'https://www.lalzin.com';

/* ------------------------------------------------------------ QUOTAS */
/** Codes de connexion : durée de validité et nombre d'essais. */
export const CODE_TTL_MS = 15 * 60 * 1000;
export const CODE_MAX_TRIES = 5;
/** Envois de codes : 10 / heure / IP, 3 / heure et 10 / jour / email. */
export const CODES_PER_IP_PER_HOUR = 10;
export const CODES_PER_EMAIL_PER_HOUR = 3;
export const CODES_PER_EMAIL_PER_DAY = 10;
/** Événements : 60 / heure / installation, 300 / heure / IP. */
export const EVENTS_PER_INSTALL_PER_HOUR = 60;
export const EVENTS_PER_IP_PER_HOUR = 300;

export const VERSION_RE = /^\d+\.\d+\.\d+$/;

/* ═════════════════════════════════════════════════════════ RÉGLAGES */
export type ChangelogEntry = {
  version: string;
  /** AAAA-MM-JJ */
  date: string;
  notes: { fr: string[]; en: string[] };
};

export type ConnectSettings = {
  /** Version publiée de l'app Connect (x.y.z). */
  version: string;
  /** Dossier R2 de l'app ; la clé est <dossier>/<version>/<fichier>. */
  folder: string;
  /** Nom du fichier d'installation par OS ; vide = pas encore disponible. */
  files: Record<OS, string>;
  /** Notes de version par slug de plugin, de la plus récente à la plus ancienne. */
  changelog: Record<string, ChangelogEntry[]>;
};

/**
 * Valeurs par défaut, tant que rien n'est enregistré dans /admin.
 * La version annoncée de Connect est celle-ci, ou celle réglée dans
 * l'onglet Connect de l'admin (qui fait autorité).
 */
export const CONNECT_DEFAULT_VERSION = '0.1.0';
export const CONNECT_DEFAULT_FOLDER = 'groove-knobs-connect';

export const defaultConnectSettings: ConnectSettings = {
  version: CONNECT_DEFAULT_VERSION,
  folder: CONNECT_DEFAULT_FOLDER,
  files: { macos: '', windows: '' },
  changelog: {},
};

const SETTINGS_TABLE = 'site_content';
const SETTINGS_ROW = 'connect';

export async function getConnectSettings(): Promise<ConnectSettings> {
  noStore(); // un réglage modifié doit être visible immédiatement
  const sb = supabaseServer();
  if (!sb) return defaultConnectSettings;
  try {
    const { data, error } = await sb.from(SETTINGS_TABLE).select('data').eq('id', SETTINGS_ROW).maybeSingle();
    if (error || !data?.data) return defaultConnectSettings;
    const s = data.data as Partial<ConnectSettings>;
    return {
      version: s.version && VERSION_RE.test(s.version) ? s.version : defaultConnectSettings.version,
      folder: s.folder?.trim() || defaultConnectSettings.folder,
      files: { macos: s.files?.macos ?? '', windows: s.files?.windows ?? '' },
      changelog: s.changelog && typeof s.changelog === 'object' ? s.changelog : {},
    };
  } catch {
    return defaultConnectSettings;
  }
}

export async function saveConnectSettings(settings: ConnectSettings): Promise<{ ok: boolean; error?: string }> {
  const sb = supabaseServer();
  if (!sb) return { ok: false, error: 'Supabase non configuré' };
  const { error } = await sb
    .from(SETTINGS_TABLE)
    .upsert({ id: SETTINGS_ROW, data: settings, updated_at: new Date().toISOString() });
  return error ? { ok: false, error: error.message } : { ok: true };
}

/* ----------------------------------------------- fichier de l'app Connect */
/** Variables de secours : clé R2 complète de l'installateur, par OS. */
const ENV_KEYS: Record<OS, string | undefined> = {
  macos: process.env.CONNECT_R2_KEY_MACOS?.trim() || undefined,
  windows: process.env.CONNECT_R2_KEY_WINDOWS?.trim() || undefined,
};

export type ConnectFile = { key: string; filename: string };

/**
 * Où trouver l'installateur de Connect pour un OS :
 *  1. le fichier réglé dans /admin → <dossier>/<version>/<fichier> ;
 *  2. sinon la variable CONNECT_R2_KEY_MACOS / CONNECT_R2_KEY_WINDOWS
 *     (clé R2 complète) ;
 *  3. sinon null : « bientôt disponible ».
 */
export function connectFile(settings: ConnectSettings, os: OS): ConnectFile | null {
  const file = settings.files[os]?.trim();
  if (file) {
    const folder = settings.folder.replace(/^\/+|\/+$/g, '') || CONNECT_DEFAULT_FOLDER;
    return { key: `${folder}/${settings.version}/${file}`, filename: file };
  }
  const key = ENV_KEYS[os];
  if (key) return { key, filename: key.split('/').pop() || key };
  return null;
}

export function connectAvailability(settings: ConnectSettings): Record<OS, boolean> {
  return { macos: Boolean(connectFile(settings, 'macos')), windows: Boolean(connectFile(settings, 'windows')) };
}

/* ═════════════════════════════════════════════════════════ CATALOGUE */
/**
 * Noms des produits tels qu'ils sont installés (« <nom>.vst3 »,
 * « <nom>.component »). Déduits de `includes` quand l'installateur en
 * contient plusieurs (Kick Lock → Kick Lock + Kick Lock Send), sinon le nom.
 */
export function bundlesOf(plugin: Plugin): string[] {
  const inc = plugin.downloads.macos?.includes ?? plugin.downloads.windows?.includes;
  return inc?.length ? [...inc] : [plugin.name];
}

/** Compare deux versions x.y.z (négatif si a < b). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

export type CatalogPlugin = {
  slug: string;
  name: string;
  version: string;
  tagline: string;
  page: string;
  os: Record<OS, boolean>;
  bundles: string[];
  changelog: { version: string; date: string; notes: string[] }[];
};

export type Catalog = {
  updated: string;
  connect: { version: string; macos: boolean; windows: boolean };
  plugins: CatalogPlugin[];
};

export async function buildCatalog(lang: Lang): Promise<Catalog> {
  const [plugins, settings] = await Promise.all([getPlugins(), getConnectSettings()]);
  const other: Lang = lang === 'fr' ? 'en' : 'fr';

  return {
    updated: new Date().toISOString().slice(0, 10),
    connect: { version: settings.version, ...connectAvailability(settings) },
    plugins: plugins
      .filter((p) => availableOS(p).length > 0)
      .map((p) => ({
        slug: p.slug,
        name: p.name,
        version: p.version,
        tagline: p.tagline[lang] || p.tagline[other] || '',
        page: `${SITE_BASE}/plugins/${p.slug}`,
        os: { macos: isOSAvailable(p, 'macos'), windows: isOSAvailable(p, 'windows') },
        bundles: bundlesOf(p),
        changelog: [...(settings.changelog[p.slug] ?? [])]
          .filter((e) => VERSION_RE.test(e.version))
          .sort((a, b) => compareVersions(b.version, a.version) || b.date.localeCompare(a.date))
          .map((e) => ({
            version: e.version,
            date: e.date,
            // Notes dans la langue demandée, sinon dans l'autre.
            notes: e.notes?.[lang]?.length ? e.notes[lang] : e.notes?.[other] ?? [],
          })),
      })),
  };
}

/* ═════════════════════════════════════════════════ CODES DE CONNEXION */
export type CodeQuota = { ok: true } | { ok: false };

export async function checkCodeQuotas(email: string, ipHash: string | null): Promise<CodeQuota> {
  const sb = supabaseServer();
  if (!sb) return { ok: true };
  const now = Date.now();
  const hourAgo = new Date(now - 3600_000).toISOString();
  const dayAgo = new Date(now - 24 * 3600_000).toISOString();

  const compte = async (col: 'ip_hash' | 'email', value: string, since: string) => {
    const { count } = await sb
      .from(CODES_TABLE)
      .select('id', { count: 'exact', head: true })
      .eq(col, value)
      .gte('created_at', since);
    return count ?? 0;
  };

  if (ipHash && (await compte('ip_hash', ipHash, hourAgo)) >= CODES_PER_IP_PER_HOUR) return { ok: false };
  if ((await compte('email', email, hourAgo)) >= CODES_PER_EMAIL_PER_HOUR) return { ok: false };
  if ((await compte('email', email, dayAgo)) >= CODES_PER_EMAIL_PER_DAY) return { ok: false };
  return { ok: true };
}

export async function createCode(params: {
  email: string;
  codeHash: string;
  lang: Lang;
  ipHash: string | null;
}): Promise<string | null> {
  const sb = supabaseServer();
  if (!sb) return null;
  const { data, error } = await sb
    .from(CODES_TABLE)
    .insert({
      email: params.email,
      code_hash: params.codeHash,
      lang: params.lang,
      ip_hash: params.ipHash,
      expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
    })
    .select('id')
    .single();
  if (error || !data) return null;
  return (data as { id: string }).id;
}

/** Un email qui n'a pas pu partir ne doit pas consommer de quota. */
export async function deleteCode(id: string): Promise<void> {
  const sb = supabaseServer();
  if (!sb) return;
  await sb.from(CODES_TABLE).delete().eq('id', id);
}

type CodeRow = { id: string; code_hash: string; attempts: number };

/** Dernier code encore utilisable pour cet email (non utilisé, non expiré). */
export async function latestCode(email: string): Promise<CodeRow | null> {
  const sb = supabaseServer();
  if (!sb) return null;
  const { data, error } = await sb
    .from(CODES_TABLE)
    .select('id, code_hash, attempts')
    .eq('email', email)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return data as CodeRow;
}

/**
 * Compte un essai. Mise à jour conditionnelle (attempts = valeur lue) :
 * deux essais simultanés ne peuvent pas se partager le même compteur.
 * Renvoie false si l'essai n'a pas pu être compté (on refuse alors).
 */
export async function countAttempt(row: CodeRow): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return false;
  const { data, error } = await sb
    .from(CODES_TABLE)
    .update({ attempts: row.attempts + 1 })
    .eq('id', row.id)
    .eq('attempts', row.attempts)
    .select('id');
  return !error && Array.isArray(data) && data.length === 1;
}

/** Code accepté : il ne resservira pas, ni aucun autre code en attente. */
export async function consumeCodes(email: string): Promise<void> {
  const sb = supabaseServer();
  if (!sb) return;
  await sb.from(CODES_TABLE).update({ used_at: new Date().toISOString() }).eq('email', email).is('used_at', null);
}

/* ═══════════════════════════════════════════════ COMPTES ET APPAREILS */
/** Crée le compte au premier code validé (jamais avant : rien à énumérer). */
export async function upsertAccount(email: string): Promise<string | null> {
  const sb = supabaseServer();
  if (!sb) return null;
  const { data, error } = await sb
    .from(ACCOUNTS_TABLE)
    .upsert({ email, last_seen_at: new Date().toISOString() }, { onConflict: 'email' })
    .select('id')
    .single();
  if (error || !data) return null;
  return (data as { id: string }).id;
}

export async function createDevice(accountId: string, os: OS, name: string | null): Promise<string | null> {
  const sb = supabaseServer();
  if (!sb) return null;
  const { data, error } = await sb
    .from(DEVICES_TABLE)
    .insert({ account_id: accountId, os, name, last_seen_at: new Date().toISOString() })
    .select('id')
    .single();
  if (error || !data) return null;
  return (data as { id: string }).id;
}

/**
 * L'appareil existe-t-il, appartient-il au compte du jeton, et n'est-il
 * pas révoqué ? Met à jour « vu pour la dernière fois » au passage.
 */
export async function deviceActive(accountId: string, deviceId: string): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return false;
  const { data, error } = await sb
    .from(DEVICES_TABLE)
    .select('id, revoked')
    .eq('id', deviceId)
    .eq('account_id', accountId)
    .maybeSingle();
  if (error || !data || (data as { revoked: boolean }).revoked) return false;
  const now = new Date().toISOString();
  await Promise.all([
    sb.from(DEVICES_TABLE).update({ last_seen_at: now }).eq('id', deviceId),
    sb.from(ACCOUNTS_TABLE).update({ last_seen_at: now }).eq('id', accountId),
  ]).catch(() => undefined);
  return true;
}

/* ═══════════════════════════════════════════════════ TÉLÉCHARGEMENTS */
/**
 * Une ligne dans plugin_downloads, comme pour le site, avec en plus la
 * source (« connect » ou « site »), le type (install / update) et la
 * version de départ. Sans les colonnes de supabase/connect.sql, on
 * retombe sur une ligne simple : le compteur ne doit jamais bloquer.
 */
export async function logConnectDownload(params: {
  plugin: string;
  os: OS;
  version: string;
  source: 'connect' | 'site';
  kind: 'install' | 'update' | null;
  fromVersion: string | null;
}): Promise<void> {
  const sb = supabaseServer();
  if (!sb) return;
  const base = { request_id: null, plugin: params.plugin, os: params.os, version: params.version };
  const { error } = await sb
    .from(DOWNLOADS_TABLE)
    .insert({ ...base, source: params.source, kind: params.kind, from_version: params.fromVersion });
  if (error) await sb.from(DOWNLOADS_TABLE).insert(base);
}

/* ═════════════════════════════════════════════════════════ ÉVÉNEMENTS */
export type ConnectEventKind = 'update_installed' | 'install_installed' | 'uninstalled' | 'app_opened';
export const EVENT_KINDS: ConnectEventKind[] = ['update_installed', 'install_installed', 'uninstalled', 'app_opened'];

export async function eventQuotaOk(installId: string, ipHash: string | null): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return true;
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await sb
    .from(EVENTS_TABLE)
    .select('id', { count: 'exact', head: true })
    .eq('install_id', installId)
    .gte('created_at', hourAgo);
  if ((count ?? 0) >= EVENTS_PER_INSTALL_PER_HOUR) return false;
  if (ipHash) {
    const { count: parIP } = await sb
      .from(EVENTS_TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .gte('created_at', hourAgo);
    if ((parIP ?? 0) >= EVENTS_PER_IP_PER_HOUR) return false;
  }
  return true;
}

export async function insertEvent(ev: {
  installId: string;
  deviceId: string | null;
  slug: string;
  from: string;
  to: string;
  os: OS;
  kind: ConnectEventKind;
  ipHash: string | null;
}): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return true;
  const { error } = await sb.from(EVENTS_TABLE).insert({
    install_id: ev.installId,
    device_id: ev.deviceId,
    slug: ev.slug,
    from_version: ev.from || null,
    to_version: ev.to || null,
    os: ev.os,
    kind: ev.kind,
    ip_hash: ev.ipHash,
  });
  return !error;
}

/* ═════════════════════════════════════════════════════ STATS ADMIN */
type Periodes = { total: number; d7: number; d30: number };

export type ConnectStats = {
  updates: Periodes;
  installs: Periodes;
  uninstalls: Periodes;
  /** Par plugin : mises à jour et installations faites par Connect. */
  byPlugin: { slug: string; updates: Periodes; installs: Periodes; versions: { version: string; count: number }[] }[];
  downloads: {
    connect: Periodes;
    site: Periodes;
    connectByKind: { install: number; update: number };
    /** Téléchargements de l'app Connect elle-même (page /plugins/connect ou p=connect). */
    app: Periodes;
  };
  /** Installations de Connect actives (un événement dans les 30 derniers jours). */
  active: { total: number; macos: number; windows: number };
  accounts: number;
  devices: { total: number; active30: number; revoked: number };
  /** Message SQL quand une table ou une colonne manque (connect.sql pas lancé). */
  error: string | null;
};

async function selectAll<T>(table: string, columns: string): Promise<{ rows: T[]; error: string | null }> {
  const sb = supabaseServer();
  if (!sb) return { rows: [], error: null };
  const PAGE = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from(table)
      .select(columns)
      .order('created_at', { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) return { rows, error: `${table} : ${error.message}` };
    if (!data) break;
    rows.push(...(data as T[]));
    if (data.length < PAGE) break;
  }
  return { rows, error: null };
}

const vide = (): Periodes => ({ total: 0, d7: 0, d30: 0 });

export async function getConnectStats(): Promise<ConnectStats | null> {
  const sb = supabaseServer();
  if (!sb) return null;

  const now = Date.now();
  const t7 = now - 7 * 24 * 3600_000;
  const t30 = now - 30 * 24 * 3600_000;
  const ajoute = (p: Periodes, iso: string) => {
    const t = new Date(iso).getTime();
    p.total++;
    if (t >= t30) p.d30++;
    if (t >= t7) p.d7++;
  };

  type Ev = { install_id: string; slug: string; kind: string; to_version: string | null; os: string; created_at: string };
  type Dl = { plugin: string; source: string | null; kind: string | null; created_at: string };
  type Dev = { revoked: boolean; last_seen_at: string | null; created_at: string };

  const [events, downloads, devices, accountsRes] = await Promise.all([
    selectAll<Ev>(EVENTS_TABLE, 'install_id, slug, kind, to_version, os, created_at'),
    selectAll<Dl>(DOWNLOADS_TABLE, 'plugin, source, kind, created_at'),
    selectAll<Dev>(DEVICES_TABLE, 'revoked, last_seen_at, created_at'),
    sb.from(ACCOUNTS_TABLE).select('id', { count: 'exact', head: true }),
  ]);

  const stats: ConnectStats = {
    updates: vide(),
    installs: vide(),
    uninstalls: vide(),
    byPlugin: [],
    downloads: { connect: vide(), site: vide(), connectByKind: { install: 0, update: 0 }, app: vide() },
    active: { total: 0, macos: 0, windows: 0 },
    accounts: accountsRes.count ?? 0,
    devices: { total: 0, active30: 0, revoked: 0 },
    error: events.error ?? downloads.error ?? devices.error ?? accountsRes.error?.message ?? null,
  };

  const parPlugin = new Map<string, { updates: Periodes; installs: Periodes; versions: Map<string, number> }>();
  const plugin = (slug: string) => {
    let p = parPlugin.get(slug);
    if (!p) parPlugin.set(slug, (p = { updates: vide(), installs: vide(), versions: new Map() }));
    return p;
  };
  // Lignes triées de la plus récente à la plus ancienne : le premier OS vu est le dernier connu.
  const actifs = new Map<string, string>();

  for (const e of events.rows) {
    if (new Date(e.created_at).getTime() >= t30 && !actifs.has(e.install_id)) actifs.set(e.install_id, e.os);
    if (e.kind === 'update_installed') {
      ajoute(stats.updates, e.created_at);
      const p = plugin(e.slug);
      ajoute(p.updates, e.created_at);
      const v = e.to_version || '?';
      p.versions.set(v, (p.versions.get(v) ?? 0) + 1);
    } else if (e.kind === 'install_installed') {
      ajoute(stats.installs, e.created_at);
      ajoute(plugin(e.slug).installs, e.created_at);
    } else if (e.kind === 'uninstalled') {
      ajoute(stats.uninstalls, e.created_at);
    }
  }

  stats.byPlugin = [...parPlugin.entries()]
    .map(([slug, p]) => ({
      slug,
      updates: p.updates,
      installs: p.installs,
      versions: [...p.versions.entries()]
        .map(([version, count]) => ({ version, count }))
        .sort((a, b) => (VERSION_RE.test(a.version) && VERSION_RE.test(b.version) ? compareVersions(b.version, a.version) : 0)),
    }))
    .sort((a, b) => b.updates.total + b.installs.total - (a.updates.total + a.installs.total));

  for (const os of actifs.values()) {
    stats.active.total++;
    if (os === 'macos') stats.active.macos++;
    else if (os === 'windows') stats.active.windows++;
  }

  for (const d of downloads.rows) {
    if (d.plugin === CONNECT_SLUG) {
      ajoute(stats.downloads.app, d.created_at);
    } else if (d.source === 'connect') {
      ajoute(stats.downloads.connect, d.created_at);
      if (d.kind === 'install') stats.downloads.connectByKind.install++;
      if (d.kind === 'update') stats.downloads.connectByKind.update++;
    } else {
      ajoute(stats.downloads.site, d.created_at);
    }
  }

  for (const d of devices.rows) {
    stats.devices.total++;
    if (d.revoked) stats.devices.revoked++;
    else if (d.last_seen_at && new Date(d.last_seen_at).getTime() >= t30) stats.devices.active30++;
  }

  return stats;
}
