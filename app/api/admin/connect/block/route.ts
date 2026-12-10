/**
 * POST /api/admin/connect/block { value, blocked, note? }
 *   value : une adresse email OU une empreinte de jeton (22 caractères) ;
 *   blocked : true pour bloquer, false pour débloquer.
 * Un jeton bloqué ne peut plus rien télécharger via Connect (403). Bloquer
 * une adresse bloque tous ses jetons : ils portent la même empreinte.
 * Admin authentifié requis.
 */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { SESSION_COOKIE, verifyToken } from '@/lib/auth';
import { setBlocked } from '@/lib/connect';
import { EMAIL_HASH_RE, connectTokenConfigured, emailHash } from '@/lib/connectToken';
import { supabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const schema = z.object({
  value: z.string().trim().min(1).max(254),
  blocked: z.boolean(),
  note: z.string().trim().max(120).optional(),
});

export async function POST(req: Request) {
  if (!(await verifyToken(cookies().get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ ok: false, error: 'Non autorisé' }, { status: 401 });
  }
  if (!supabaseConfigured || !connectTokenConfigured) {
    return NextResponse.json({ ok: false, error: 'Supabase ou CONNECT_TOKEN_SECRET manquant' }, { status: 503 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON invalide' }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Entrée invalide' }, { status: 400 });
  const { value, blocked } = parsed.data;

  // Adresse → son empreinte ; sinon, une empreinte telle quelle.
  const hash = value.includes('@') ? emailHash(value) : EMAIL_HASH_RE.test(value) ? value : null;
  if (!hash) return NextResponse.json({ ok: false, error: 'Ni une adresse, ni une empreinte valide' }, { status: 400 });

  // La note ne doit pas contenir l'adresse : on ne garde que l'empreinte.
  const ok = await setBlocked(hash, blocked, parsed.data.note || null);
  if (!ok) return NextResponse.json({ ok: false, error: 'Échec (connect.sql exécuté ?)' }, { status: 500 });
  return NextResponse.json({ ok: true, hash });
}
