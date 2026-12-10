/**
 * ════════════════════════════════════════════════════════════════════
 *  POST /api/connect/verify { email, code, os, device? } → jeton de l'app
 * ════════════════════════════════════════════════════════════════════
 *  Code valable 15 minutes, 5 essais au plus (compteur en base). Au
 *  succès : compte créé ou retrouvé, appareil enregistré, jeton HMAC de
 *  2 ans portant uniquement l'id du compte et celui de l'appareil.
 *  Toute erreur de code répond { ok: false, error: "code" }.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  CODE_MAX_TRIES,
  consumeCodes,
  countAttempt,
  createDevice,
  latestCode,
  upsertAccount,
} from '@/lib/connect';
import { codeMatches, connectTokenConfigured, signConnectToken } from '@/lib/connectToken';
import { supabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  code: z.string().trim().regex(/^\d{6}$/),
  os: z.enum(['macos', 'windows']),
  device: z.string().optional(),
});

const refus = (status: number) => NextResponse.json({ ok: false, error: 'code' }, { status });

/** Nom de l'ordinateur : sans caractères de contrôle, 60 caractères au plus. */
function nomAppareil(raw?: string): string | null {
  if (!raw) return null;
  const propre = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  return propre || null;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return refus(400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return refus(400);
  const { email, code, os } = parsed.data;

  if (!supabaseConfigured || !connectTokenConfigured) {
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 });
  }

  const row = await latestCode(email);
  if (!row || row.attempts >= CODE_MAX_TRIES) return refus(401);
  // L'essai est compté AVANT la comparaison : pas d'essai gratuit.
  if (!(await countAttempt(row))) return refus(401);
  if (!codeMatches(email, code, row.code_hash)) return refus(401);

  await consumeCodes(email);
  const accountId = await upsertAccount(email);
  const deviceId = accountId ? await createDevice(accountId, os, nomAppareil(parsed.data.device)) : null;
  const token = accountId && deviceId ? signConnectToken(accountId, deviceId) : null;
  if (!token) return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 });

  return NextResponse.json({ ok: true, token });
}
