/**
 * ════════════════════════════════════════════════════════════════════
 *  POST /api/connect/verify { email, code, challenge, lang?, newsletter? }
 *  → { ok: true, token }
 * ════════════════════════════════════════════════════════════════════
 *  Seconde étape de la vérification UNIQUE de l'adresse. Le défi rendu
 *  par /api/connect/login est contrôlé (signature, 15 min, empreinte
 *  email + code) ; si c'est bon :
 *   - une ligne dans connect_emails (upsert : date, langue, newsletter) ;
 *   - newsletter cochée → ajout à l'audience Resend, comme sur le site ;
 *   - jeton de 2 ans, qui ne porte que l'empreinte de l'adresse.
 *
 *  → 400 invalid · 401 code (faux, expiré, défi invalide) · 429 quota
 *    · 503 unavailable
 *
 *  Essais limités en mémoire (best-effort sur Vercel) : 5 par défi,
 *  30 / heure / IP. Voir la limite du défi sans état dans lib/connectToken.ts.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { isConnectEnabled } from '@/lib/pluginConfig';
import { z } from 'zod';
import { addToAudience } from '@/lib/email';
import { TRIES_PER_CHALLENGE, VERIFY_PER_IP_PER_HOUR, rateLimitOk, upsertVerifiedEmail } from '@/lib/connect';
import {
  CHALLENGE_TTL_MS,
  checkChallenge,
  connectTokenConfigured,
  emailHash,
  signConnectToken,
} from '@/lib/connectToken';
import { supabaseConfigured } from '@/lib/supabase';
import { clientIP } from '../../plugins/shared';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  code: z.string().trim().regex(/^\d{6}$/),
  challenge: z.string().min(10).max(500),
  lang: z.enum(['fr', 'en']).default('fr'),
  newsletter: z.boolean().default(false),
});

const refus = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  if (!(await isConnectEnabled())) {
    return NextResponse.json({ ok: false, error: 'disabled' }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return refus(400, 'invalid');
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return refus(400, 'invalid');
  const { email, code, challenge, lang, newsletter } = parsed.data;

  if (!supabaseConfigured || !connectTokenConfigured) return refus(503, 'unavailable');

  // L'essai est compté AVANT la comparaison : pas d'essai gratuit.
  const ip = clientIP(req) ?? '?';
  if (
    !rateLimitOk(`verify-ip:${ip}`, VERIFY_PER_IP_PER_HOUR) ||
    !rateLimitOk(`verify-k:${challenge.slice(-22)}`, TRIES_PER_CHALLENGE, CHALLENGE_TTL_MS)
  ) {
    return refus(429, 'quota');
  }

  if (checkChallenge(challenge, email, code) !== 'ok') return refus(401, 'code');

  const hash = emailHash(email);
  const token = hash ? signConnectToken(hash) : null;
  if (!token || !(await upsertVerifiedEmail(email, lang, newsletter))) return refus(503, 'unavailable');
  if (newsletter) await addToAudience(email);

  return NextResponse.json({ ok: true, token });
}
