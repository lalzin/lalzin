/**
 * ════════════════════════════════════════════════════════════════════
 *  POST /api/connect/login { email, lang } — envoie un code à 6 chiffres
 * ════════════════════════════════════════════════════════════════════
 *  Première étape de la vérification UNIQUE de l'adresse dans l'app.
 *  Rien n'est écrit en base : le code part par email (Resend, FR / EN) et
 *  l'app reçoit un défi signé (lib/connectToken.ts) qu'elle renverra à
 *  /api/connect/verify avec le code.
 *
 *  → 200 { ok: true, challenge }
 *  → 400 invalid · 429 quota · 502 mail · 503 unavailable
 *
 *  Quotas en mémoire (best-effort sur Vercel, une instance = un compteur) :
 *  10 codes / heure / IP, 3 / heure et 10 / jour / adresse.
 *  Pas de Turnstile : le widget a besoin d'un navigateur, l'app de bureau
 *  ne peut pas l'afficher.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { isConnectEnabled } from '@/lib/pluginConfig';
import { z } from 'zod';
import { emailConfigured, sendConnectCode } from '@/lib/email';
import {
  CODES_PER_EMAIL_PER_DAY,
  CODES_PER_EMAIL_PER_HOUR,
  CODES_PER_IP_PER_HOUR,
  rateLimitOk,
} from '@/lib/connect';
import { connectTokenConfigured, emailHash, newLoginCode, signChallenge } from '@/lib/connectToken';
import { clientIP } from '../../plugins/shared';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  lang: z.enum(['fr', 'en']).default('fr'),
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
  const { email, lang } = parsed.data;

  if (!connectTokenConfigured || !emailConfigured) return refus(503, 'unavailable');

  // Clés du limiteur : IP et empreinte de l'adresse (jamais l'adresse en clair).
  const ip = clientIP(req) ?? '?';
  const h = emailHash(email) as string;
  if (
    !rateLimitOk(`login-ip:${ip}`, CODES_PER_IP_PER_HOUR) ||
    !rateLimitOk(`login-mail-h:${h}`, CODES_PER_EMAIL_PER_HOUR) ||
    !rateLimitOk(`login-mail-d:${h}`, CODES_PER_EMAIL_PER_DAY, 24 * 3600_000)
  ) {
    return refus(429, 'quota');
  }

  const code = newLoginCode();
  const challenge = signChallenge(email, code);
  if (!challenge) return refus(503, 'unavailable');

  const sent = await sendConnectCode(email, code, lang);
  if (!sent.ok) return refus(502, 'mail');

  return NextResponse.json({ ok: true, challenge });
}
