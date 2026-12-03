/**
 * Codes à 6 chiffres (TOTP, RFC 6238) : la double authentification de
 * l'admin, compatible avec toute appli d'authentification (Google
 * Authenticator, 1Password, Authy…).
 *
 * Active seulement si ADMIN_TOTP_SECRET (base32) est défini sur Vercel.
 * Générer le secret : npm run set-totp
 */
const PAS_SEC = 30;
const FENETRE = 1; // tolère un pas d'écart (horloge du téléphone)

const bs = (u: Uint8Array): BufferSource => u as unknown as BufferSource;

function base32(s: string): Uint8Array {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const net = s.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let val = 0;
  const out: number[] = [];
  for (const c of net) {
    val = (val << 5) | alpha.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Uint8Array.from(out);
}

async function code(cle: CryptoKey, pas: number): Promise<string> {
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setBigUint64(0, BigInt(pas));
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', cle, bs(msg)));
  const o = h[h.length - 1] & 0x0f;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, '0');
}

/** Vérifie un code ; renvoie le pas de temps utilisé (anti-rejeu) ou null. */
export async function verifierTotp(saisi: string, secret: string): Promise<number | null> {
  const propre = saisi.replace(/\s/g, '');
  if (!/^\d{6}$/.test(propre)) return null;
  const cle = await crypto.subtle.importKey('raw', bs(base32(secret)), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const maintenant = Math.floor(Date.now() / 1000 / PAS_SEC);
  let trouve: number | null = null;
  // Pas de sortie anticipée : même durée de calcul que le code soit bon ou non.
  for (let d = -FENETRE; d <= FENETRE; d++) {
    if ((await code(cle, maintenant + d)) === propre && trouve === null) trouve = maintenant + d;
  }
  return trouve;
}
