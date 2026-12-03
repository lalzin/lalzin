/**
 * POST /api/admin/login — connexion à l'admin.
 *
 * Ordre des contrôles :
 *  1. verrouillage anti brute force (par IP et global, lib/adminSecurity) ;
 *  2. Turnstile, si les clés sont configurées (bloque les robots) ;
 *  3. identifiant + mot de passe (hash PBKDF2, comparaison à temps constant) ;
 *  4. code à 6 chiffres, si ADMIN_TOTP_SECRET est défini (double authentification).
 * Chaque échec est journalisé. E-mail d'alerte seulement en cas de risque :
 * verrouillage, ou connexion réussie depuis une adresse inconnue.
 */
import { NextResponse } from 'next/server';
import { SESSION_COOKIE, cookieOptions, safeEqual, signToken, verifyPassword } from '@/lib/auth';
import {
  ECHECS_PAR_IP,
  adresseConnue,
  alerter,
  blocage,
  empreinteIP,
  ipClient,
  journaliser,
  totpDejaUtilise,
} from '@/lib/adminSecurity';
import { verifierTotp } from '@/lib/totp';
import { verifyTurnstile } from '@/lib/turnstile';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Aucune valeur par défaut : tout vient des variables d'environnement.
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH; // recommandé (hash PBKDF2)
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD; // repli optionnel (clair)
const TOTP_SECRET = process.env.ADMIN_TOTP_SECRET;

const REFUS = 'Identifiants ou code incorrects';

export async function POST(req: Request) {
  // Fail-closed : si l'admin n'est pas configuré, on refuse tout.
  if (!ADMIN_USERNAME || (!ADMIN_PASSWORD_HASH && !ADMIN_PASSWORD)) {
    return NextResponse.json(
      { ok: false, error: 'Admin non configuré (variables d’environnement manquantes)' },
      { status: 503 },
    );
  }

  const ip = ipClient(req);
  const ipHash = await empreinteIP(ip);

  const minutes = await blocage(ipHash);
  if (minutes > 0) {
    return NextResponse.json(
      { ok: false, error: `Trop de tentatives. Réessaie dans ${minutes} min.` },
      { status: 429, headers: { 'Retry-After': String(minutes * 60) } },
    );
  }

  let username = '';
  let password = '';
  let code = '';
  let turnstileToken: string | undefined;
  try {
    const body = await req.json();
    username = String(body.username ?? '').slice(0, 200);
    password = String(body.password ?? '').slice(0, 500);
    code = String(body.code ?? '').slice(0, 20);
    turnstileToken = body.turnstileToken ? String(body.turnstileToken) : undefined;
  } catch {
    return NextResponse.json({ ok: false, error: 'Requête invalide' }, { status: 400 });
  }

  if (!(await verifyTurnstile(turnstileToken, ip ?? undefined))) {
    return NextResponse.json({ ok: false, error: 'Vérification anti-robot échouée, réessaie.' }, { status: 400 });
  }

  const userOk = safeEqual(username, ADMIN_USERNAME);
  const passOk = ADMIN_PASSWORD_HASH
    ? await verifyPassword(password, ADMIN_PASSWORD_HASH)
    : safeEqual(password, ADMIN_PASSWORD as string);
  const pas = TOTP_SECRET ? await verifierTotp(code, TOTP_SECRET) : 0;
  const codeOk = pas !== null && !(TOTP_SECRET && userOk && passOk && (await totpDejaUtilise(pas)));

  // Temporisation : ralentit les essais en série.
  await new Promise((r) => setTimeout(r, 600));

  if (!userOk || !passOk || !codeOk) {
    await journaliser('login_fail', ipHash, { mdp: userOk && passOk, code: codeOk });
    const restant = await blocage(ipHash);
    if (restant > 0) {
      await journaliser('lockout', ipHash);
      await alerter(
        'Connexion verrouillée',
        [
          `${ECHECS_PAR_IP} essais ratés ou plus : la connexion à l’admin est bloquée ${restant} min.`,
          userOk && passOk
            ? 'ATTENTION : le mot de passe était BON, seul le code à 6 chiffres a bloqué. Change le mot de passe.'
            : 'Le mot de passe était faux.',
        ],
        req,
      );
    }
    return NextResponse.json({ ok: false, error: REFUS }, { status: 401 });
  }

  const token = await signToken(username);
  if (!token) {
    return NextResponse.json({ ok: false, error: 'AUTH_SECRET manquant côté serveur' }, { status: 503 });
  }

  // Vérifié avant de journaliser cette connexion, sinon l'adresse serait toujours « connue ».
  const nouvelle = !(await adresseConnue(ipHash));
  await journaliser('login_ok', ipHash, TOTP_SECRET ? { pas } : undefined);
  if (nouvelle) {
    await alerter(
      'Connexion depuis une adresse inconnue',
      ['Connexion réussie à l’admin de lalzin.com depuis une adresse jamais vue ces 90 derniers jours.'],
      req,
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
  return res;
}
