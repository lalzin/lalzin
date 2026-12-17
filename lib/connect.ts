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
 *   - les adresses vérifiées une fois (connect_emails), les quotas de
 *     téléchargement par jeton (connect_token_counts), les jetons bloqués
 *     (connect_blocked) et les compteurs agrégés (connect_counts).
 *
 *  Pas de compte ni de session : l'app vérifie l'email UNE fois et garde
 *  un jeton signé (lib/connectToken.ts). Les événements sont anonymes :
 *  chaque mise à jour, installation, désinstallation ou téléchargement
 *  incrémente UNE ligne par jour × plugin × OS × type × version (fonction
 *  SQL connect_count) au lieu d'insérer une ligne par événement.
 *  Tables : RLS activée, aucune policy publique ; seule la clé
 *  service_role utilisée ici y accède. SQL : supabase/connect.sql.
 * ════════════════════════════════════════════════════════════════════
 */
import { unstable_noStore as noStore } from 'next/cache';
import type { BaseLang as Lang } from './locales';
import { SHA256_RE, availableOS, bundlesFile, hasBundles, isOSAvailable, type OS, type Plugin } from './plugins';
import { signedManifest, type ManifestLine, type SignedManifest } from './connectManifest';
import { getDownloadables, getPlugins } from './pluginConfig';
import { supabaseServer } from './supabase';

/* ------------------------------------------------------------ TABLES */
export const COUNTS_TABLE = 'connect_counts';
export const EMAILS_TABLE = 'connect_emails';
export const BLOCKED_TABLE = 'connect_blocked';

/** Slug réservé à l'app elle-même (téléchargements et événements). */
export const CONNECT_SLUG = 'connect';

/** Domaine écrit en toutes lettres, comme dans /plugins/versions.json. */
export const SITE_BASE = 'https://www.lalzin.com';

/* ------------------------------------------------------------ QUOTAS */
/**
 * Limites par IP, comptées EN MÉMOIRE (aucune écriture en base) :
 * best-effort sur Vercel, chaque instance a son propre compteur et le
 * repart de zéro à chaque démarrage à froid. Suffisant pour freiner un
 * script qui martèle l'API ; la vraie protection reste la validation
 * stricte (slug connu, version publiée, OS, type).
 */
export const EVENTS_PER_IP_PER_HOUR = 120;
export const DOWNLOADS_PER_IP_PER_HOUR = 60;
/** Envoi de codes : 10 / heure / IP ; 3 / heure et 10 / jour / adresse. */
export const CODES_PER_IP_PER_HOUR = 10;
export const CODES_PER_EMAIL_PER_HOUR = 3;
export const CODES_PER_EMAIL_PER_DAY = 10;
/** Validation : 30 essais / heure / IP, 5 essais par défi (sur ses 15 min). */
export const VERIFY_PER_IP_PER_HOUR = 30;
export const TRIES_PER_CHALLENGE = 5;

/**
 * Quotas de téléchargement par jeton, comptés EN BASE (fiables) par la
 * fonction SQL connect_download : un upsert par téléchargement accordé,
 * rien d'écrit pour un refus.
 */
export const DOWNLOADS_PER_PLUGIN_PER_TOKEN_PER_DAY = 5;
export const DOWNLOADS_PER_TOKEN_PER_HOUR = 30;
/** Durée de l'URL R2 présignée rendue à l'app (secondes). */
export const CONNECT_PRESIGN_TTL_SEC = 5 * 60;

export const VERSION_RE = /^\d+\.\d+\.\d+$/;

/* ═════════════════════════════════════════════════════════ RÉGLAGES */
export type ChangelogEntry = {
  version: string;
  /** AAAA-MM-JJ */
  date: string;
  notes: { fr: string[]; en: string[] };
};

export type ConnectSum = { version: string; sha256: string; bytes: number };

export type ConnectSettings = {
  /** Version publiée de l'app Connect (x.y.z). */
  version: string;
  /** Dossier R2 de l'app ; la clé est <dossier>/<version>/<fichier>. */
  folder: string;
  /** Nom du fichier d'installation par OS ; vide = pas encore disponible. */
  files: Record<OS, string>;
  /**
   * Empreinte de l'installateur par OS (calculée par l'admin à l'envoi),
   * pour la version `version` de l'entrée : elle donne la ligne « connect »
   * du manifeste signé, avec laquelle l'app vérifie sa propre mise à jour.
   */
  sums?: Partial<Record<OS, ConnectSum>>;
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

/** Noms produits par scripts/make_connect_installer_mac.sh et GrooveKnobsConnect.iss. */
export const CONNECT_INSTALLER_NAME: Record<OS, (version: string) => string> = {
  macos: (v) => `GrooveKnobsConnect-${v}-macOS.pkg`,
  windows: (v) => `GrooveKnobsConnect-${v}-Windows-Setup.exe`,
};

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
      sums: sumsValides(s.sums),
      changelog: s.changelog && typeof s.changelog === 'object' ? s.changelog : {},
    };
  } catch {
    return defaultConnectSettings;
  }
}

function sumsValides(brut: unknown): Partial<Record<OS, ConnectSum>> {
  const out: Partial<Record<OS, ConnectSum>> = {};
  if (!brut || typeof brut !== 'object') return out;
  for (const os of ['macos', 'windows'] as OS[]) {
    const v = (brut as Record<string, Partial<ConnectSum> | undefined>)[os];
    if (v && typeof v.version === 'string' && VERSION_RE.test(v.version) && typeof v.sha256 === 'string' && SHA256_RE.test(v.sha256)) {
      out[os] = { version: v.version, sha256: v.sha256, bytes: Number.isFinite(v.bytes) && (v.bytes as number) > 0 ? Math.floor(v.bytes as number) : 0 };
    }
  }
  return out;
}

/**
 * Lignes « connect » du manifeste : l'installateur de chaque OS servi pour la
 * version publiée, quand son empreinte est connue pour cette même version.
 */
export function connectManifestLines(settings: ConnectSettings): ManifestLine[] {
  const lignes: ManifestLine[] = [];
  for (const os of ['macos', 'windows'] as OS[]) {
    const s = settings.sums?.[os];
    if (s && s.version === settings.version && connectFile(settings, os)) {
      lignes.push({ slug: CONNECT_SLUG, version: settings.version, os, format: 'installer', sha256: s.sha256, size: s.bytes });
    }
  }
  return lignes;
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
  /**
   * Informatif (l'app ne se fie qu'au manifeste signé) : le zip des bundles
   * macOS, quand il est proposé, à demander par &format=bundles.
   */
  bundle?: { os: 'macos'; format: 'bundles'; file: string; sha256: string; size: number | null };
  /** Informatif : SHA-256 et taille des installateurs dont l'empreinte est connue. */
  installers?: Partial<Record<OS, { sha256: string; size: number | null }>>;
};

export type Catalog = {
  updated: string;
  connect: { version: string; macos: boolean; windows: boolean };
  plugins: CatalogPlugin[];
  /** Manifeste signé (lib/connectManifest.ts) ; absent sans CONNECT_MANIFEST_KEY. */
  manifest?: SignedManifest;
};

/** Champs informatifs « bundle » et « installers » d'un plugin du catalogue. */
function fichiersSignes(p: Plugin): Pick<CatalogPlugin, 'bundle' | 'installers'> {
  const out: Pick<CatalogPlugin, 'bundle' | 'installers'> = {};
  const installers: Partial<Record<OS, { sha256: string; size: number | null }>> = {};
  for (const os of ['macos', 'windows'] as OS[]) {
    const d = p.downloads[os];
    if (isOSAvailable(p, os) && d.sha256 && SHA256_RE.test(d.sha256)) installers[os] = { sha256: d.sha256, size: d.bytes ?? null };
  }
  if (Object.keys(installers).length) out.installers = installers;
  if (hasBundles(p)) {
    const b = p.downloads.macos.bundles!;
    out.bundle = { os: 'macos', format: 'bundles', file: bundlesFile(p)!, sha256: b.sha256!, size: b.bytes ?? null };
  }
  return out;
}

export async function buildCatalog(lang: Lang): Promise<Catalog> {
  const [plugins, settings] = await Promise.all([getPlugins(), getConnectSettings()]);
  const other: Lang = lang === 'fr' ? 'en' : 'fr';
  const listes = plugins.filter((p) => availableOS(p).length > 0);
  const manifest = signedManifest(listes, connectManifestLines(settings));

  return {
    updated: new Date().toISOString().slice(0, 10),
    connect: { version: settings.version, ...connectAvailability(settings) },
    ...(manifest ? { manifest } : {}),
    plugins: listes
      .map((p) => ({
        slug: p.slug,
        name: p.name,
        version: p.version,
        tagline: p.tagline[lang] || p.tagline[other] || '',
        page: `${SITE_BASE}/plugins/${p.slug}`,
        os: { macos: isOSAvailable(p, 'macos'), windows: isOSAvailable(p, 'windows') },
        bundles: bundlesOf(p),
        ...fichiersSignes(p),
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

/* ═══════════════════════════════════════════ LIMITEUR EN MÉMOIRE */
const fenetres = new Map<string, { debut: number; n: number }>();

/**
 * true si `cle` (ex. « event:<ip> ») reste sous `max` appels par heure.
 * Best-effort : mémoire de l'instance Vercel uniquement (voir QUOTAS).
 */
export function rateLimitOk(cle: string, max: number, fenetreMs = 3600_000): boolean {
  const now = Date.now();
  // Ménage : la table ne doit pas grossir sans fin sur une instance chaude.
  if (fenetres.size > 5000) {
    for (const [k, v] of fenetres) if (now - v.debut >= fenetreMs) fenetres.delete(k);
    if (fenetres.size > 5000) fenetres.clear();
  }
  const f = fenetres.get(cle);
  if (!f || now - f.debut >= fenetreMs) {
    fenetres.set(cle, { debut: now, n: 1 });
    return true;
  }
  f.n++;
  return f.n <= max;
}

/* ═══════════════════════════════════════════ VERSIONS PUBLIÉES (cache) */
/**
 * Version publiée de chaque slug (plugins, suite, app Connect), gardée
 * 5 minutes en mémoire : l'endpoint d'événements valide les versions
 * reçues sans relire Supabase à chaque appel.
 */
let versionsCache: { at: number; map: Map<string, string> } | null = null;

export async function publishedVersions(): Promise<Map<string, string>> {
  if (versionsCache && Date.now() - versionsCache.at < 5 * 60_000) return versionsCache.map;
  const [plugins, settings] = await Promise.all([getDownloadables(), getConnectSettings()]);
  const map = new Map<string, string>(plugins.map((p) => [p.slug, p.version]));
  map.set(CONNECT_SLUG, settings.version);
  versionsCache = { at: Date.now(), map };
  return map;
}

/* ═════════════════════════════════════════════════════════ COMPTEURS */
export type ConnectCountKind =
  | 'update_installed'
  | 'install_installed'
  | 'uninstalled'
  | 'download_install'
  | 'download_update';

/** Types envoyés par l'app (POST /api/connect/event). */
export const EVENT_KINDS = ['update_installed', 'install_installed', 'uninstalled'] as const;
export type ConnectEventKind = (typeof EVENT_KINDS)[number];

/**
 * +1 sur la ligne du jour (UTC) : un seul upsert via la fonction SQL
 * connect_count. Ne bloque jamais : un compteur raté est simplement perdu.
 */
export async function countConnect(c: { slug: string; os: OS; kind: ConnectCountKind; toVersion: string }): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return true;
  try {
    const { error } = await sb.rpc('connect_count', {
      p_slug: c.slug,
      p_os: c.os,
      p_kind: c.kind,
      p_to_version: c.toVersion,
    });
    if (error) console.error('[connect] compteur :', error.message);
    return !error;
  } catch {
    return false;
  }
}

/* ═══════════════════════════════════════════════ ADRESSES VÉRIFIÉES */
/**
 * Une ligne par adresse vérifiée (upsert) : date de vérification, langue,
 * accord newsletter. Rien d'autre (ni IP, ni appareil, ni historique).
 */
export async function upsertVerifiedEmail(email: string, lang: Lang, newsletter: boolean): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return false;
  const { error } = await sb
    .from(EMAILS_TABLE)
    .upsert({ email, verified_at: new Date().toISOString(), lang, newsletter }, { onConflict: 'email' });
  if (error) console.error('[connect] adresse vérifiée :', error.message);
  return !error;
}

/* ═══════════════════════════════════════════════ TÉLÉCHARGEMENTS */
export type DownloadGate = 'ok' | 'blocked' | 'plugin_day' | 'hour' | 'error';

/**
 * Un seul appel SQL (connect_download) : jeton bloqué ? quotas du jeton
 * (par plugin et par jour, toutes confondues par heure) ? Si tout va bien,
 * +1 sur le compteur du jeton ET sur connect_counts (download_install /
 * download_update). Un refus n'écrit rien.
 */
export async function gateDownload(p: {
  tokenHash: string;
  slug: string;
  os: OS;
  kind: 'install' | 'update';
  version: string;
}): Promise<DownloadGate> {
  const sb = supabaseServer();
  if (!sb) return 'error';
  try {
    const { data, error } = await sb.rpc('connect_download', {
      p_token_hash: p.tokenHash,
      p_slug: p.slug,
      p_os: p.os,
      p_kind: p.kind === 'update' ? 'download_update' : 'download_install',
      p_version: p.version,
      p_max_plugin_day: DOWNLOADS_PER_PLUGIN_PER_TOKEN_PER_DAY,
      p_max_hour: DOWNLOADS_PER_TOKEN_PER_HOUR,
    });
    if (error) {
      console.error('[connect] quota de téléchargement :', error.message);
      return 'error';
    }
    return data === 'ok' || data === 'blocked' || data === 'plugin_day' || data === 'hour' ? data : 'error';
  } catch {
    return 'error';
  }
}

/* ═══════════════════════════════════════════════ JETONS BLOQUÉS */
export type BlockedRow = { token_hash: string; note: string | null; created_at: string };

export async function listBlocked(): Promise<BlockedRow[]> {
  const sb = supabaseServer();
  if (!sb) return [];
  const { data } = await sb
    .from(BLOCKED_TABLE)
    .select('token_hash, note, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  return (data as BlockedRow[] | null) ?? [];
}

export async function setBlocked(tokenHash: string, blocked: boolean, note: string | null): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return false;
  const { error } = blocked
    ? await sb.from(BLOCKED_TABLE).upsert({ token_hash: tokenHash, note }, { onConflict: 'token_hash' })
    : await sb.from(BLOCKED_TABLE).delete().eq('token_hash', tokenHash);
  return !error;
}

/* ═════════════════════════════════════════════════════ STATS ADMIN */
type Periodes = { total: number; d7: number; d30: number };

export type ConnectStats = {
  updates: Periodes;
  installs: Periodes;
  uninstalls: Periodes;
  /** Par plugin : mises à jour et installations faites par Connect. */
  byPlugin: {
    slug: string;
    updates: Periodes;
    installs: Periodes;
    uninstalls: number;
    versions: { version: string; count: number }[];
  }[];
  downloads: {
    /** Plugins téléchargés par l'app, par type. */
    install: Periodes;
    update: Periodes;
    /** L'app Connect elle-même (page /plugins/connect ou p=connect). */
    app: Periodes;
  };
  /** Adresses vérifiées dans l'app, dont accord newsletter. */
  emails: { total: number; d30: number; newsletter: number };
  /** Message SQL quand la table manque (connect.sql pas lancé). */
  error: string | null;
};

const vide = (): Periodes => ({ total: 0, d7: 0, d30: 0 });

export async function getConnectStats(): Promise<ConnectStats | null> {
  const sb = supabaseServer();
  if (!sb) return null;

  // Jours au format AAAA-MM-JJ (UTC, comme la colonne « day »).
  const jour = (msAgo: number) => new Date(Date.now() - msAgo).toISOString().slice(0, 10);
  const j7 = jour(6 * 24 * 3600_000); // aujourd'hui + 6 jours = 7 jours
  const j30 = jour(29 * 24 * 3600_000);
  const ajoute = (p: Periodes, day: string, n: number) => {
    p.total += n;
    if (day >= j30) p.d30 += n;
    if (day >= j7) p.d7 += n;
  };

  type Row = { day: string; slug: string; os: string; kind: string; to_version: string; count: number };
  const rows: Row[] = [];
  let error: string | null = null;
  // Une ligne par jour × plugin × OS × type × version : quelques milliers au plus.
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data, error: e } = await sb
      .from(COUNTS_TABLE)
      .select('day, slug, os, kind, to_version, count')
      .order('day', { ascending: false })
      .range(from, from + PAGE - 1);
    if (e) {
      error = `${COUNTS_TABLE} : ${e.message}`;
      break;
    }
    if (!data) break;
    rows.push(...(data as Row[]));
    if (data.length < PAGE) break;
  }

  // Adresses : trois comptages (head), aucune adresse lue.
  const depuis30 = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
  const [tous, recents, nl] = await Promise.all([
    sb.from(EMAILS_TABLE).select('email', { count: 'exact', head: true }),
    sb.from(EMAILS_TABLE).select('email', { count: 'exact', head: true }).gte('verified_at', depuis30),
    sb.from(EMAILS_TABLE).select('email', { count: 'exact', head: true }).eq('newsletter', true),
  ]);
  if (!error && tous.error) error = `${EMAILS_TABLE} : ${tous.error.message}`;

  const stats: ConnectStats = {
    updates: vide(),
    installs: vide(),
    uninstalls: vide(),
    byPlugin: [],
    downloads: { install: vide(), update: vide(), app: vide() },
    emails: { total: tous.count ?? 0, d30: recents.count ?? 0, newsletter: nl.count ?? 0 },
    error,
  };

  const parPlugin = new Map<string, { updates: Periodes; installs: Periodes; uninstalls: number; versions: Map<string, number> }>();
  const plugin = (slug: string) => {
    let p = parPlugin.get(slug);
    if (!p) parPlugin.set(slug, (p = { updates: vide(), installs: vide(), uninstalls: 0, versions: new Map() }));
    return p;
  };

  for (const r of rows) {
    const n = Number(r.count) || 0;
    if (r.kind === 'download_install' || r.kind === 'download_update') {
      if (r.slug === CONNECT_SLUG) ajoute(stats.downloads.app, r.day, n);
      else ajoute(r.kind === 'download_install' ? stats.downloads.install : stats.downloads.update, r.day, n);
    } else if (r.kind === 'update_installed') {
      ajoute(stats.updates, r.day, n);
      const p = plugin(r.slug);
      ajoute(p.updates, r.day, n);
      const v = r.to_version || '?';
      p.versions.set(v, (p.versions.get(v) ?? 0) + n);
    } else if (r.kind === 'install_installed') {
      ajoute(stats.installs, r.day, n);
      ajoute(plugin(r.slug).installs, r.day, n);
    } else if (r.kind === 'uninstalled') {
      ajoute(stats.uninstalls, r.day, n);
      plugin(r.slug).uninstalls += n;
    }
  }

  stats.byPlugin = [...parPlugin.entries()]
    .map(([slug, p]) => ({
      slug,
      updates: p.updates,
      installs: p.installs,
      uninstalls: p.uninstalls,
      versions: [...p.versions.entries()]
        .map(([version, count]) => ({ version, count }))
        .sort((a, b) => (VERSION_RE.test(a.version) && VERSION_RE.test(b.version) ? compareVersions(b.version, a.version) : 0)),
    }))
    .sort((a, b) => b.updates.total + b.installs.total - (a.updates.total + a.installs.total));

  return stats;
}
