/**
 * ════════════════════════════════════════════════════════════════════
 *  POST /api/connect/login { email, lang } — envoie un code à 6 chiffres
 * ════════════════════════════════════════════════════════════════════
 *  Validation → quotas (par IP hachée et par email, comptés en base)
 *  → code enregistré sous forme d'empreinte → email Resend (FR / EN).
 *
 *  Réponse identique que l'adresse ait un compte ou non ({ ok: true }) :
 *  le compte n'est créé qu'à la validation du code, rien à énumérer.
 *  Pas de Turnstile : l'app de bureau ne peut pas l'afficher ; les quotas
 *  et la limite de 5 essais par code tiennent ce rôle.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { emailConfigured, sendConnectCode } from '@/lib/email';
import { hashIP } from '@/lib/downloadToken';
import { checkCodeQuotas, createCode, deleteCode } from '@/lib/connect';
import { connectTokenConfigured, hashLoginCode, newLoginCode } from '@/lib/connectToken';
import { supabaseConfigured } from '@/lib/supabase';
import { clientIP } from '../../plugins/shared';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  lang: z.enum(['fr', 'en']).default('fr'),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
  const { email, lang } = parsed.data;

  // Sans base, sans secret ou sans Resend, aucun code ne pourrait être validé.
  if (!supabaseConfigured || !connectTokenConfigured || !emailConfigured) {
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 });
  }

  const ip = clientIP(req);
  const ipHash = ip ? await hashIP(ip) : null;
  const quota = await checkCodeQuotas(email, ipHash);
  if (!quota.ok) return NextResponse.json({ ok: false, error: 'quota' }, { status: 429 });

  const code = newLoginCode();
  const id = await createCode({ email, codeHash: hashLoginCode(email, code), lang, ipHash });
  if (!id) return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 });

  const sent = await sendConnectCode(email, code, lang);
  if (!sent.ok) {
    await deleteCode(id); // une panne de notre côté ne coûte pas de quota
    return NextResponse.json({ ok: false, error: 'mail' }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
