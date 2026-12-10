/**
 * ════════════════════════════════════════════════════════════════════
 *  GET /api/connect/app?os=<macos|windows> — télécharger l'app Connect
 * ════════════════════════════════════════════════════════════════════
 *  Lien direct des boutons de /plugins/connect, sans email : l'app est
 *  gratuite et c'est elle qui demande ensuite l'adresse. Compteur dans
 *  plugin_downloads (plugin « connect », source « site »), puis 302 vers
 *  une URL R2 présignée de 15 minutes.
 *  Installateur pas encore réglé → retour sur la page, qui affiche
 *  « bientôt disponible ».
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { CONNECT_SLUG, connectFile, getConnectSettings, logConnectDownload } from '@/lib/connect';
import { presignDownload, r2Configured } from '@/lib/r2';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const os = new URL(req.url).searchParams.get('os');
  const retour = () => NextResponse.redirect(new URL('/plugins/connect', req.url), 302);
  if (os !== 'macos' && os !== 'windows') return retour();

  const settings = await getConnectSettings();
  const file = connectFile(settings, os);
  if (!file || !r2Configured) return retour();

  const url = await presignDownload(file.key, file.filename);
  if (!url) return retour();

  await logConnectDownload({
    plugin: CONNECT_SLUG,
    os,
    version: settings.version,
    source: 'site',
    kind: 'install',
    fromVersion: null,
  });
  return NextResponse.redirect(url, 302);
}
