/**
 * ════════════════════════════════════════════════════════════════════
 *  GET /api/connect/app?os=<macos|windows> — télécharger l'app Connect
 * ════════════════════════════════════════════════════════════════════
 *  Lien direct des boutons de /plugins/connect, sans email ni compte :
 *  l'app est gratuite. +1 dans connect_counts (slug « connect »,
 *  download_install), puis 302 vers une URL R2 présignée de 5 minutes.
 *  Même limite par IP que /api/connect/download (60 / heure, en mémoire,
 *  best-effort) ; au-delà, retour sur la page.
 *  Installateur pas encore réglé → retour sur la page, qui affiche
 *  « bientôt disponible ».
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { isConnectEnabled } from '@/lib/pluginConfig';
import { CONNECT_PRESIGN_TTL_SEC, CONNECT_SLUG, DOWNLOADS_PER_IP_PER_HOUR, connectFile, countConnect, getConnectSettings, rateLimitOk } from '@/lib/connect';
import { presignDownload, r2Configured } from '@/lib/r2';
import { clientIP } from '../../plugins/shared';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  if (!(await isConnectEnabled())) {
    return NextResponse.json({ ok: false, error: 'disabled' }, { status: 404 });
  }
  const os = new URL(req.url).searchParams.get('os');
  const retour = () => NextResponse.redirect(new URL('/plugins/connect', req.url), 302);
  if (os !== 'macos' && os !== 'windows') return retour();
  if (!rateLimitOk(`download:${clientIP(req) ?? '?'}`, DOWNLOADS_PER_IP_PER_HOUR)) return retour();

  const settings = await getConnectSettings();
  const file = connectFile(settings, os);
  if (!file || !r2Configured) return retour();

  const url = await presignDownload(file.key, file.filename, CONNECT_PRESIGN_TTL_SEC);
  if (!url) return retour();

  await countConnect({ slug: CONNECT_SLUG, os, kind: 'download_install', toVersion: settings.version });
  return NextResponse.redirect(url, 302);
}
