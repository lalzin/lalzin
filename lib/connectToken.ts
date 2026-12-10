/**
 * ════════════════════════════════════════════════════════════════════
 *  GROOVE KNOBS CONNECT — jetons et codes de connexion (HMAC-SHA256)
 * ════════════════════════════════════════════════════════════════════
 *  Même principe que lib/downloadToken.ts : charge utile en base64url +
 *  signature. Le jeton de l'app vit 2 ans et ne porte que deux
 *  identifiants techniques : le compte (a) et l'appareil (d). Aucun email,
 *  aucun nom : il peut être stocké sur la machine sans risque.
 *
 *  Les codes à 6 chiffres envoyés par email ne sont jamais stockés en
 *  clair : seule leur empreinte HMAC (liée à l'email) est en base.
 *
 *  Secret : CONNECT_TOKEN_SECRET (jamais préfixé NEXT_PUBLIC).
 *  Serveur uniquement (routes en runtime nodejs).
 * ════════════════════════════════════════════════════════════════════
 */
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

const DAY = 24 * 3600 * 1000;
/** Durée de vie du jeton de l'app : 2 ans. */
export const CONNECT_TOKEN_MAX_AGE_MS = 730 * DAY;

const SECRET = process.env.CONNECT_TOKEN_SECRET;

export const connectTokenConfigured = Boolean(SECRET);

export type ConnectClaims = {
  /** id du compte (connect_accounts) */
  a: string;
  /** id de l'appareil (connect_devices) */
  d: string;
  /** expiration (ms epoch) */
  exp: number;
};

const b64url = (buf: Buffer) => buf.toString('base64url');

function sign(data: string): string {
  return b64url(createHmac('sha256', SECRET as string).update(data).digest());
}

/** Comparaison à temps constant (anti timing-attack). */
function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function signConnectToken(accountId: string, deviceId: string): string | null {
  if (!SECRET) return null;
  const claims: ConnectClaims = { a: accountId, d: deviceId, exp: Date.now() + CONNECT_TOKEN_MAX_AGE_MS };
  // Préfixe « c1 » : distingue ce jeton de ceux du site (autre secret de toute façon).
  const body = b64url(Buffer.from(JSON.stringify(claims)));
  return `c1.${body}.${sign(`c1.${body}`)}`;
}

/** Renvoie les claims si la signature est bonne ET le jeton non expiré. */
export function verifyConnectToken(token: string | null | undefined): ConnectClaims | null {
  if (!SECRET || !token || token.length > 1000) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'c1') return null;
  const [prefix, body, sig] = parts;
  if (!safeEqual(sig, sign(`${prefix}.${body}`))) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as ConnectClaims;
    if (!claims?.exp || claims.exp < Date.now()) return null;
    if (!UUID.test(claims.a ?? '') || !UUID.test(claims.d ?? '')) return null;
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

/* --------------------------------------------------- codes à 6 chiffres */
/** Code aléatoire uniforme, « 000000 » à « 999999 ». */
export function newLoginCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/** Empreinte stockée en base : HMAC(secret, email + code). */
export function hashLoginCode(email: string, code: string): string {
  return sign(`code:${email.toLowerCase()}:${code}`);
}

export function codeMatches(email: string, code: string, storedHash: string): boolean {
  if (!SECRET) return false;
  return safeEqual(hashLoginCode(email, code), storedHash);
}
