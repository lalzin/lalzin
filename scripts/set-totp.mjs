/**
 * Double authentification de l'admin (code à 6 chiffres).
 *
 *   npm run set-totp            → crée un secret, l'écrit dans .env.local
 *                                 et affiche quoi saisir dans l'appli
 *   npm run set-totp -- 123456  → vérifie un code de l'appli contre le
 *                                 secret de .env.local (avant de l'activer sur Vercel)
 *
 * Le secret ne quitte jamais cette machine : à recopier à la main dans
 * l'appli d'authentification et dans Vercel (ADMIN_TOTP_SECRET).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const ENV = '.env.local';

const versBase32 = (buf) => {
  let bits = 0, val = 0, out = '';
  for (const b of buf) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += ALPHA[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += ALPHA[(val << (5 - bits)) & 31];
  return out;
};
const depuisBase32 = (s) => {
  let bits = 0, val = 0; const out = [];
  for (const c of s.toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    val = (val << 5) | ALPHA.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
};
const code = (secret, pas) => {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(pas));
  const h = createHmac('sha1', depuisBase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
};

const lignes = existsSync(ENV) ? readFileSync(ENV, 'utf8').split('\n') : [];
const actuel = lignes.find((l) => l.startsWith('ADMIN_TOTP_SECRET='))?.split('=')[1];
const saisi = process.argv[2];

if (saisi) {
  if (!actuel) { console.error('Aucun ADMIN_TOTP_SECRET dans .env.local : lance d’abord npm run set-totp'); process.exit(1); }
  const pas = Math.floor(Date.now() / 30000);
  const ok = [-1, 0, 1].some((d) => code(actuel, pas + d) === saisi.replace(/\s/g, ''));
  console.log(ok ? 'Code bon : tu peux mettre ADMIN_TOTP_SECRET sur Vercel.' : 'Code faux : vérifie l’heure du téléphone ou la saisie du secret.');
  process.exit(ok ? 0 : 1);
}

const secret = versBase32(randomBytes(20));
const autres = lignes.filter((l) => l && !l.startsWith('ADMIN_TOTP_SECRET='));
writeFileSync(ENV, [...autres, `ADMIN_TOTP_SECRET=${secret}`, ''].join('\n'));

const uri = `otpauth://totp/LALZIN%20Admin?secret=${secret}&issuer=LALZIN&algorithm=SHA1&digits=6&period=30`;
console.log(`
Secret écrit dans .env.local.

1. Dans ton appli d'authentification : « Ajouter » → « Saisir une clé »
     Compte : LALZIN Admin
     Clé    : ${secret}
     Type   : basé sur l'heure
   (ou colle ce lien dans un gestionnaire qui l'accepte : ${uri})

2. Vérifie : npm run set-totp -- <le code affiché par l'appli>

3. Sur Vercel → Settings → Environment Variables :
     ADMIN_TOTP_SECRET = ${secret}
   puis redéploie. Le champ « Code à 6 chiffres » apparaît sur /admin/login.

Garde ce secret dans ton gestionnaire de mots de passe : sans lui ni ton
téléphone, il faudra retirer ADMIN_TOTP_SECRET de Vercel pour te reconnecter.
`);
