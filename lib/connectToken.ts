/**
 * ════════════════════════════════════════════════════════════════════
 *  GROOVE KNOBS CONNECT — défi de vérification et jeton (HMAC-SHA256)
 * ════════════════════════════════════════════════════════════════════
 *  Vérification de l'email UNE fois, sans table de codes ni de sessions :
 *
 *   1. /api/connect/login tire un code à 6 chiffres, l'envoie par email
 *      et rend à l'app un « défi » signé : { h: HMAC(email + code), exp }.
 *      Le code n'est stocké nulle part ; sans le secret, le défi ne permet
 *      pas de retrouver le code.
 *   2. /api/connect/verify reçoit email + code + défi : signature, date
 *      d'expiration (15 min) et empreinte vérifiées → jeton de l'app.
 *
 *  Limite assumée (défi sans état) : un défi n'est pas « consommé ». Pendant
 *  ses 15 minutes, seuls les limiteurs en mémoire (best-effort sur Vercel :
 *  par IP et par défi) freinent les essais ; l'espace de 10^6 codes et la
 *  courte durée font le reste. Un défi rejoué avec le bon code ne donne
 *  qu'un jeton de plus pour la même adresse.
 *
 *  Le jeton (2 ans) ne porte que l'empreinte de l'email (« e », HMAC
 *  tronqué), jamais l'adresse : il peut être stocké sur la machine sans
 *  risque. Cette empreinte sert aux quotas de téléchargement et au blocage
 *  (connect_blocked) ; elle est la même à chaque vérification de l'adresse.
 *
 *  Secret : CONNECT_TOKEN_SECRET (jamais préfixé NEXT_PUBLIC).
 *  Serveur uniquement (routes en runtime nodejs).
 * ════════════════════════════════════════════════════════════════════
 */
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

const DAY = 24 * 3600 * 1000;
/** Durée de vie du jeton de l'app : 2 ans (l'app redemande l'email après). */
export const CONNECT_TOKEN_MAX_AGE_MS = 730 * DAY;
/** Durée de vie d'un défi (et donc du code envoyé par email). */
export const CHALLENGE_TTL_MS = 15 * 60 * 1000;

const SECRET = process.env.CONNECT_TOKEN_SECRET;

export const connectTokenConfigured = Boolean(SECRET);

const b64url = (buf: Buffer) => buf.toString('base64url');

function mac(data: string): Buffer {
  return createHmac('sha256', SECRET as string).update(data).digest();
}

function sign(data: string): string {
  return b64url(mac(data));
}

/** Comparaison à temps constant (anti timing-attack). */
function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Empreinte stable d'une adresse (22 caractères base64url, 128 bits).
 * Même valeur dans le jeton, dans connect_blocked et dans les quotas.
 */
export function emailHash(email: string): string | null {
  if (!SECRET) return null;
  return b64url(mac(`email:${normalizeEmail(email)}`).subarray(0, 16));
}

/** Format d'une empreinte (contrôle des entrées admin). */
export const EMAIL_HASH_RE = /^[A-Za-z0-9_-]{22}$/;

/* ═══════════════════════════════════════════════════════════════ JETON */
export type ConnectClaims = {
  /** empreinte de l'email (emailHash) */
  e: string;
  /** expiration (ms epoch) */
  exp: number;
};

export function signConnectToken(hash: string): string | null {
  if (!SECRET) return null;
  const claims: ConnectClaims = { e: hash, exp: Date.now() + CONNECT_TOKEN_MAX_AGE_MS };
  // Préfixe « c2 » : la version avec compte (« c1 ») n'est jamais sortie.
  const body = b64url(Buffer.from(JSON.stringify(claims)));
  return `c2.${body}.${sign(`c2.${body}`)}`;
}

/** Renvoie les claims si la signature est bonne ET le jeton non expiré. */
export function verifyConnectToken(token: string | null | undefined): ConnectClaims | null {
  if (!SECRET || !token || token.length > 500) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'c2') return null;
  const [prefix, body, sig] = parts;
  if (!safeEqual(sig, sign(`${prefix}.${body}`))) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as ConnectClaims;
    if (!claims?.exp || claims.exp < Date.now()) return null;
    if (!EMAIL_HASH_RE.test(claims.e ?? '')) return null;
    return claims;
  } catch {
    return null;
  }
}

/** Jeton lu dans l'en-tête « Authorization: Bearer <jeton> ». */
export function bearer(req: Request): string | null {
  const h = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(\S+)$/i.exec(h.trim());
  return m ? m[1] : null;
}

/* ═══════════════════════════════════════════════════════════════ DÉFI */
/** Code aléatoire uniforme, « 000000 » à « 999999 ». */
export function newLoginCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

function codeHash(email: string, code: string): string {
  return sign(`code:${normalizeEmail(email)}:${code}`);
}

/** Défi signé à rendre à l'app : il ne contient ni l'email ni le code. */
export function signChallenge(email: string, code: string): string | null {
  if (!SECRET) return null;
  const body = b64url(Buffer.from(JSON.stringify({ h: codeHash(email, code), exp: Date.now() + CHALLENGE_TTL_MS })));
  return `k1.${body}.${sign(`k1.${body}`)}`;
}

export type ChallengeCheck = 'ok' | 'invalid' | 'expired' | 'wrong';

export function checkChallenge(challenge: string, email: string, code: string): ChallengeCheck {
  if (!SECRET || !challenge || challenge.length > 500) return 'invalid';
  const parts = challenge.split('.');
  if (parts.length !== 3 || parts[0] !== 'k1') return 'invalid';
  const [prefix, body, sig] = parts;
  if (!safeEqual(sig, sign(`${prefix}.${body}`))) return 'invalid';
  try {
    const c = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { h?: string; exp?: number };
    if (!c?.h || !c.exp) return 'invalid';
    if (c.exp < Date.now()) return 'expired';
    return safeEqual(codeHash(email, code), c.h) ? 'ok' : 'wrong';
  } catch {
    return 'invalid';
  }
}
