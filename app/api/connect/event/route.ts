/**
 * ════════════════════════════════════════════════════════════════════
 *  POST /api/connect/event — ce que l'app Connect a fait sur la machine
 * ════════════════════════════════════════════════════════════════════
 *  { installId, token?, slug, from, to, os, kind }
 *  kind : update_installed | install_installed | uninstalled | app_opened
 *
 *  C'est ce qui compte les mises à jour réellement installées. L'installId
 *  est un uuid anonyme tiré par l'app ; le jeton, s'il est fourni et
 *  valide, rattache l'événement à l'appareil (jamais à un email). Un
 *  jeton invalide est ignoré, l'événement est gardé.
 *  Quotas : 60 / heure par installation, 300 / heure par IP hachée.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ALL_PLUGINS, SUITE_SLUG } from '@/lib/plugins';
import { CONNECT_SLUG, EVENT_KINDS, VERSION_RE, eventQuotaOk, insertEvent, type ConnectEventKind } from '@/lib/connect';
import { verifyConnectToken } from '@/lib/connectToken';
import { hashIP } from '@/lib/downloadToken';
import { clientIP } from '../../plugins/shared';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Slugs acceptés : tous les plugins connus, la suite et l'app elle-même. */
const SLUGS = new Set([...ALL_PLUGINS.map((p) => p.slug), SUITE_SLUG, CONNECT_SLUG]);
const version = z.union([z.literal(''), z.string().regex(VERSION_RE)]);

const schema = z
  .object({
    installId: z.string().uuid(),
    token: z.string().max(1000).optional(),
    slug: z.string().max(60).refine((s) => SLUGS.has(s)),
    from: version.default(''),
    to: version,
    os: z.enum(['macos', 'windows']),
    kind: z.enum(EVENT_KINDS as [ConnectEventKind, ...ConnectEventKind[]]),
  })
  // Une installation (ou une mise à jour) installe forcément une version.
  .refine((e) => !(e.kind === 'update_installed' || e.kind === 'install_installed') || e.to !== '');

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  const ev = parsed.data;
  const installId = ev.installId.toLowerCase();

  const ip = clientIP(req);
  const ipHash = ip ? await hashIP(ip) : null;
  if (!(await eventQuotaOk(installId, ipHash))) {
    return NextResponse.json({ ok: false, error: 'quota' }, { status: 429 });
  }

  const claims = ev.token ? verifyConnectToken(ev.token) : null;
  const saved = await insertEvent({
    installId,
    deviceId: claims?.d ?? null,
    slug: ev.slug,
    from: ev.from,
    to: ev.to,
    os: ev.os,
    kind: ev.kind,
    ipHash,
  });
  if (!saved) return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 });
  return NextResponse.json({ ok: true });
}
