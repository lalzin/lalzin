/**
 * ════════════════════════════════════════════════════════════════════
 *  GET /api/connect/download?p=<slug>&os=<macos|windows>
 *                            &kind=<install|update>&from=<version>
 *  En-tête : Authorization: Bearer <jeton de l'app>
 * ════════════════════════════════════════════════════════════════════
 *  Jeton valide et appareil non révoqué → ligne dans plugin_downloads
 *  (source « connect », type, version de départ) → redirection 302 vers
 *  une URL R2 présignée de 15 minutes, comme /api/plugins/download.
 *
 *  p=connect télécharge l'app Connect elle-même, si son installateur est
 *  réglé (onglet Connect de /admin, ou CONNECT_R2_KEY_MACOS / _WINDOWS).
 *
 *  401 { ok:false, error:"token" } : jeton absent, faux, expiré ou révoqué.
 *  404 { ok:false, error:"not_found" } : plugin ou OS indisponible.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { CONNECT_SLUG, VERSION_RE, connectFile, deviceActive, getConnectSettings, logConnectDownload } from '@/lib/connect';
import { bearer, verifyConnectToken } from '@/lib/connectToken';
import { isOSAvailable, r2Key, type OS } from '@/lib/plugins';
import { getDownloadable } from '@/lib/pluginConfig';
import { presignDownload, r2Configured } from '@/lib/r2';
import { supabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const json = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('p') ?? '';
  const os = searchParams.get('os');
  const kindParam = searchParams.get('kind');
  const from = searchParams.get('from') ?? '';

  // 1. Jeton d'abord : rien n'est révélé à un appel non authentifié.
  if (!supabaseConfigured) return json(503, 'unavailable');
  const claims = verifyConnectToken(bearer(req));
  if (!claims || !(await deviceActive(claims.a, claims.d))) return json(401, 'token');

  // 2. Paramètres.
  if (os !== 'macos' && os !== 'windows') return json(404, 'not_found');
  const kind = kindParam === 'update' ? 'update' : kindParam === 'install' || !kindParam ? 'install' : null;
  if (!kind || (from && !VERSION_RE.test(from))) return json(400, 'invalid');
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
    key = r2Key(plugin, os);
    filename = plugin.downloads[os].file;
    version = plugin.version;
  }

  const url = await presignDownload(key, filename);
  if (!url) return json(503, 'unavailable');

  await logConnectDownload({
    plugin: slug,
    os,
    version,
    source: 'connect',
    kind,
    fromVersion: from || null,
  });

  return NextResponse.redirect(url, 302);
}
