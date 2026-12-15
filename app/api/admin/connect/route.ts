/**
 * GET  /api/admin/connect → statistiques de Groove Knobs Connect + réglages
 * POST /api/admin/connect → enregistre les réglages (version de l'app,
 *                           installateurs R2, notes de version des plugins)
 * Admin authentifié requis (même session que le reste de /admin).
 */
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { SESSION_COOKIE, verifyToken } from '@/lib/auth';
import {
  CONNECT_DEFAULT_FOLDER,
  DOWNLOADS_PER_PLUGIN_PER_TOKEN_PER_DAY,
  DOWNLOADS_PER_TOKEN_PER_HOUR,
  VERSION_RE,
  connectFile,
  getConnectSettings,
  getConnectStats,
  listBlocked,
  saveConnectSettings,
} from '@/lib/connect';
import { connectTokenConfigured } from '@/lib/connectToken';
import { emailConfigured } from '@/lib/email';
import { ALL_PLUGINS } from '@/lib/plugins';
import { r2Configured } from '@/lib/r2';
import { supabaseConfigured } from '@/lib/supabase';
import { empreinteIP, ipClient, journaliser } from '@/lib/adminSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const unauthorized = () => NextResponse.json({ ok: false, error: 'Non autorisé' }, { status: 401 });

export async function GET() {
  if (!(await verifyToken(cookies().get(SESSION_COOKIE)?.value))) return unauthorized();
  if (!supabaseConfigured) return NextResponse.json({ ok: false, error: 'Supabase non configuré' }, { status: 503 });

  const [stats, settings, blocked] = await Promise.all([getConnectStats(), getConnectSettings(), listBlocked()]);
  return NextResponse.json({
    ok: true,
    stats,
    settings,
    blocked,
    limits: { pluginDay: DOWNLOADS_PER_PLUGIN_PER_TOKEN_PER_DAY, hour: DOWNLOADS_PER_TOKEN_PER_HOUR },
    // Clés R2 effectivement servies (réglage admin ou variable d'env).
    keys: { macos: connectFile(settings, 'macos')?.key ?? null, windows: connectFile(settings, 'windows')?.key ?? null },
    plugins: ALL_PLUGINS.map((p) => ({ slug: p.slug, name: p.name, version: p.version })),
    // Booléens uniquement, aucune valeur de clé.
    services: { secret: connectTokenConfigured, resend: emailConfigured, r2: r2Configured, supabase: supabaseConfigured },
  });
}

const note = z.string().trim().min(1).max(300);
// Empreinte d'un installateur de Connect (calculée dans le navigateur à l'envoi)
const somme = z.object({
  version: z.string().trim().regex(VERSION_RE),
  sha256: z.string().trim().regex(/^[0-9a-f]{64}$/),
  bytes: z.number().int().nonnegative(),
});

const schema = z.object({
  version: z.string().trim().regex(VERSION_RE),
  folder: z
    .string()
    .trim()
    .max(120)
    .regex(/^[A-Za-z0-9._\/-]*$/),
  files: z.object({
    macos: z.string().trim().max(200).regex(/^[^/\\]*$/),
    windows: z.string().trim().max(200).regex(/^[^/\\]*$/),
  }),
  sums: z
    .object({
      macos: somme.optional(),
      windows: somme.optional(),
    })
    .optional(),
  changelog: z.record(
    z.string().max(60),
    z
      .array(
        z.object({
          version: z.string().trim().regex(VERSION_RE),
          date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
          notes: z.object({ fr: z.array(note).max(30), en: z.array(note).max(30) }),
        }),
      )
      .max(50),
  ),
});

export async function POST(req: Request) {
  if (!(await verifyToken(cookies().get(SESSION_COOKIE)?.value))) return unauthorized();
  if (!supabaseConfigured) return NextResponse.json({ ok: false, error: 'Supabase non configuré' }, { status: 503 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON invalide' }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { ok: false, error: `Réglage invalide : ${first?.path.join('.') || '?'}` },
      { status: 400 },
    );
  }

  const known = new Set(ALL_PLUGINS.map((p) => p.slug));
  const changelog = Object.fromEntries(
    Object.entries(parsed.data.changelog).filter(([slug, entries]) => known.has(slug) && entries.length > 0),
  );
  const settings = { ...parsed.data, folder: parsed.data.folder || CONNECT_DEFAULT_FOLDER, changelog };

  const result = await saveConnectSettings(settings);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error ?? 'Échec' }, { status: 500 });

  await journaliser('publish', await empreinteIP(ipClient(req)), { connect: settings.version });
  revalidatePath('/plugins/connect');
  return NextResponse.json({ ok: true });
}
