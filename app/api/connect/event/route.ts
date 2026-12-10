/**
 * ════════════════════════════════════════════════════════════════════
 *  POST /api/connect/event — ce que l'app Connect a fait sur la machine
 * ════════════════════════════════════════════════════════════════════
 *  { slug, from, to, os, kind }
 *  kind : update_installed | install_installed | uninstalled
 *
 *  C'est ce qui compte les mises à jour réellement installées. Aucune
 *  donnée personnelle, aucun identifiant d'installation : chaque
 *  événement fait +1 sur la ligne jour × plugin × OS × type × version de
 *  connect_counts (un seul upsert, fonction SQL connect_count). Version :
 *  « to » (installée), ou « from » (retirée) pour une désinstallation.
 *
 *  Garde-fous, sans écriture en base :
 *   - slug connu, version x.y.z publiée (pas plus récente que la version
 *     en ligne, lue dans un cache de 5 minutes) ;
 *   - 120 événements / heure / IP, compté en mémoire : best-effort sur
 *     Vercel (une instance = un compteur, remis à zéro au démarrage).
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { isConnectEnabled } from '@/lib/pluginConfig';
import { z } from 'zod';
import {
  EVENTS_PER_IP_PER_HOUR,
  EVENT_KINDS,
  VERSION_RE,
  compareVersions,
  countConnect,
  publishedVersions,
  rateLimitOk,
} from '@/lib/connect';
import { clientIP } from '../../plugins/shared';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const version = z.union([z.literal(''), z.string().regex(VERSION_RE)]);

const schema = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]{1,60}$/),
    from: version.default(''),
    to: version,
    os: z.enum(['macos', 'windows']),
    kind: z.enum(EVENT_KINDS),
  })
  // Une installation (ou une mise à jour) installe forcément une version.
  .refine((e) => e.kind === 'uninstalled' || e.to !== '');

const refus = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  if (!(await isConnectEnabled())) {
    return NextResponse.json({ ok: false, error: 'disabled' }, { status: 404 });
  }
  if (!rateLimitOk(`event:${clientIP(req) ?? '?'}`, EVENTS_PER_IP_PER_HOUR)) return refus(429, 'quota');

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return refus(400, 'invalid');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return refus(400, 'invalid');
  const ev = parsed.data;

  // Version comptée : celle installée, ou celle retirée pour une désinstallation.
  const v = ev.kind === 'uninstalled' ? ev.from : ev.to;

  // Slug inconnu ou version « du futur » : refusé, rien n'est compté.
  const enLigne = (await publishedVersions()).get(ev.slug);
  if (!enLigne) return refus(400, 'invalid');
  if (v && compareVersions(v, enLigne) > 0) return refus(400, 'invalid');

  const saved = await countConnect({ slug: ev.slug, os: ev.os, kind: ev.kind, toVersion: v });
  if (!saved) return refus(503, 'unavailable');
  return NextResponse.json({ ok: true });
}
