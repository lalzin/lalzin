/**
 * ════════════════════════════════════════════════════════════════════
 *  GET /api/connect/download?p=<slug>&os=<macos|windows>
 *                            &kind=<install|update>&from=<version>
 *                            [&format=bundles]
 * ════════════════════════════════════════════════════════════════════
 *  En-tête : Authorization: Bearer <jeton de l'app> (adresse vérifiée).
 *
 *  Jeton valide (signature, non expiré) → paramètres validés → un seul
 *  appel SQL connect_download (jeton bloqué ? quotas du jeton ? sinon +1
 *  sur ses compteurs et sur connect_counts) → 302 vers une URL R2
 *  présignée de 5 minutes (bucket privé, voir lib/r2.ts).
 *
 *  format=bundles (macOS, plugins seulement) : le zip des bundles signés
 *  (<Nom>-<version>-macOS-bundles.zip, rangé à côté du .pkg) au lieu de
 *  l'installateur, pour les mises à jour sans installateur. Proposé quand
 *  son SHA-256 est réglé dans /admin (sinon 404) ; mêmes jeton, limites et
 *  comptage qu'un installateur. format absent ou =installer : l'installateur.
 *
 *  p=connect télécharge l'app Connect elle-même, si son installateur est
 *  réglé (onglet Connect de /admin, ou CONNECT_R2_KEY_MACOS / _WINDOWS).
 *
 *  Limites :
 *   - par jeton, en base : 5 téléchargements par plugin et par jour (UTC),
 *     30 par heure tous plugins confondus ;
 *   - par IP, en mémoire (best-effort sur Vercel) : 60 par heure.
 *  Rien de personnel n'est journalisé.
 *
 *  401 { error:"token" }      : jeton absent, faux ou expiré → l'app
 *                               redemande l'adresse.
 *  403 { error:"blocked" }    : jeton bloqué depuis /admin.
 *  404 { error:"not_found" }  : plugin ou OS indisponible.
 *  429 { error:"quota", limit:"ip" | "plugin_day" | "hour" }.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { isConnectEnabled } from '@/lib/pluginConfig';
import {
  CONNECT_PRESIGN_TTL_SEC,
  CONNECT_SLUG,
  DOWNLOADS_PER_IP_PER_HOUR,
  VERSION_RE,
  connectFile,
  gateDownload,
  getConnectSettings,
  rateLimitOk,
} from '@/lib/connect';
import { bearer, verifyConnectToken } from '@/lib/connectToken';
import { bundlesFile, hasBundles, isOSAvailable, r2BundlesKey, r2Key, type OS } from '@/lib/plugins';
import { getDownloadable } from '@/lib/pluginConfig';
import { presignDownload, r2Configured } from '@/lib/r2';
import { clientIP } from '../../plugins/shared';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const json = (status: number, error: string, extra?: Record<string, string>) =>
  NextResponse.json({ ok: false, error, ...extra }, { status });

export async function GET(req: Request) {
  if (!(await isConnectEnabled())) {
    return NextResponse.json({ ok: false, error: 'disabled' }, { status: 404 });
  }
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('p') ?? '';
  const os = searchParams.get('os');
  const kindParam = searchParams.get('kind');
  const from = searchParams.get('from') ?? '';
  const formatParam = searchParams.get('format');

  // 1. Jeton d'abord (contrôle local, sans base) : rien n'est révélé sans lui.
  const claims = verifyConnectToken(bearer(req));
  if (!claims) return json(401, 'token');

  // 2. Paramètres (rien n'est lu en base pour une requête mal formée).
  if (os !== 'macos' && os !== 'windows') return json(404, 'not_found');
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return json(404, 'not_found');
  const kind = kindParam === 'update' ? 'update' : kindParam === 'install' || !kindParam ? 'install' : null;
  if (!kind || (from && !VERSION_RE.test(from))) return json(400, 'invalid');
  const bundles = formatParam === 'bundles';
  if (formatParam && !bundles && formatParam !== 'installer') return json(400, 'invalid');
  if (bundles && (os !== 'macos' || slug === CONNECT_SLUG)) return json(404, 'not_found');
  if (!rateLimitOk(`download:${clientIP(req) ?? '?'}`, DOWNLOADS_PER_IP_PER_HOUR)) return json(429, 'quota', { limit: 'ip' });
  if (!r2Configured) return json(503, 'unavailable');

  // 3. Fichier demandé : l'app Connect, ou un plugin (ou la suite) publié.
  let key: string;
  let filename: string;
  let version: string;
  if (slug === CONNECT_SLUG) {
    const settings = await getConnectSettings();
    const file = connectFile(settings, os);
    if (!file) return json(404, 'not_found');
    ({ key, filename } = file);
    version = settings.version;
  } else {
    const plugin = await getDownloadable(slug);
    if (!plugin || !isOSAvailable(plugin, os as OS)) return json(404, 'not_found');
    if (bundles) {
      // seulement quand son empreinte est publiée : l'app la vérifie (manifeste signé)
      const zipKey = hasBundles(plugin) ? r2BundlesKey(plugin) : null;
      const zipName = bundlesFile(plugin);
      if (!zipKey || !zipName) return json(404, 'not_found');
      key = zipKey;
      filename = zipName;
    } else {
      key = r2Key(plugin, os);
      filename = plugin.downloads[os].file;
    }
    version = plugin.version;
  }

  // 4. Blocage et quotas du jeton, comptage : un seul appel SQL.
  const gate = await gateDownload({ tokenHash: claims.e, slug, os, kind, version });
  if (gate === 'blocked') return json(403, 'blocked');
  if (gate === 'plugin_day' || gate === 'hour') return json(429, 'quota', { limit: gate });
  if (gate === 'error') return json(503, 'unavailable');

  const url = await presignDownload(key, filename, CONNECT_PRESIGN_TTL_SEC);
  if (!url) return json(503, 'unavailable');

  return NextResponse.redirect(url, 302);
}
