/**
 * ════════════════════════════════════════════════════════════════════
 *  GROOVE KNOBS CONNECT — manifeste signé
 * ════════════════════════════════════════════════════════════════════
 *  Le catalogue (/api/connect/catalog) porte un manifeste signé : la liste
 *  des fichiers que l'app peut installer, avec leur empreinte. L'app vérifie
 *  la signature avec la clé publique embarquée dans son code
 *  (apps/connect/Source/ManifestKey.h côté gk-connect), puis l'empreinte
 *  du fichier téléchargé avant de l'installer. Un manifeste faux, ou un
 *  fichier qui ne correspond pas, est refusé.
 *
 *  Texte signé (UTF-8, lignes terminées par \n, triées) :
 *
 *    gk-connect-manifest 1
 *    <slug> <version> <macos|windows> <installer|bundles> <sha256 hex> <taille>
 *
 *  - installer = le .pkg / .exe ; bundles = le zip des bundles macOS ;
 *  - taille en octets, 0 si inconnue (l'app ne vérifie alors que le SHA-256) ;
 *  - une ligne seulement quand le SHA-256 est renseigné dans /admin.
 *
 *  Signature : RSASSA-PKCS1-v1_5 avec SHA-256 (crypto.sign('sha256', …)
 *  sur une clé RSA, équivalent de `openssl dgst -sha256 -sign`), sur les
 *  octets exacts du texte, en base64. L'app reçoit le texte tel quel : rien
 *  à canonicaliser de son côté.
 *
 *  Clé privée : CONNECT_MANIFEST_KEY = PEM d'une clé RSA de 2048 bits ou
 *  plus (le PEM sur plusieurs lignes, ou ce même texte en base64 sur une
 *  ligne). Créée une fois par scripts/make_connect_manifest_key.sh (dépôt
 *  gk-connect), qui écrit aussi la clé publique dans l'app. Voir DEPLOY.md.
 * ════════════════════════════════════════════════════════════════════
 */
import { createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { SHA256_RE, hasBundles, type OS, type Plugin } from './plugins';

export const MANIFEST_HEADER = 'gk-connect-manifest 1';
export const MANIFEST_ALG = 'RSASSA-PKCS1-v1_5-SHA256';

export type ManifestLine = {
  slug: string;
  version: string;
  os: OS;
  format: 'installer' | 'bundles';
  sha256: string;
  size: number;
};

export type SignedManifest = { format: string; alg: string; text: string; signature: string };

/* ------------------------------------------------------------- CLÉ */
let cle: KeyObject | null | undefined;

/** La clé privée, lue une fois ; null si absente ou inutilisable (jamais d'exception). */
function cleDeSignature(): KeyObject | null {
  if (cle !== undefined) return cle;
  cle = null;
  const brut = process.env.CONNECT_MANIFEST_KEY?.trim();
  if (!brut) return cle;
  try {
    const pem = brut.includes('-----BEGIN') ? brut.replace(/\\n/g, '\n') : Buffer.from(brut, 'base64').toString('utf8');
    const k = createPrivateKey(pem);
    const bits = k.asymmetricKeyDetails?.modulusLength ?? 0;
    if (k.asymmetricKeyType !== 'rsa' || bits < 2048) {
      console.error('[connect] CONNECT_MANIFEST_KEY : clé RSA de 2048 bits ou plus attendue');
      return cle;
    }
    cle = k;
  } catch {
    console.error('[connect] CONNECT_MANIFEST_KEY illisible (PEM attendu)');
  }
  return cle;
}

export const manifestKeyConfigured = (): boolean => cleDeSignature() !== null;

/* ----------------------------------------------------------- TEXTE */
const SLUG_RE = /^[a-z0-9-]{1,60}$/;
const VERSION_RE = /^\d+\.\d+\.\d+$/;

/** Lignes du manifeste pour ces plugins : fichiers dont le SHA-256 est connu. */
export function manifestLines(plugins: Plugin[]): ManifestLine[] {
  const lignes: ManifestLine[] = [];
  for (const p of plugins) {
    if (!SLUG_RE.test(p.slug) || !VERSION_RE.test(p.version)) continue;
    for (const os of ['macos', 'windows'] as OS[]) {
      const d = p.downloads[os];
      if (!d?.file) continue;
      if (d.sha256 && SHA256_RE.test(d.sha256)) {
        lignes.push({ slug: p.slug, version: p.version, os, format: 'installer', sha256: d.sha256, size: d.bytes ?? 0 });
      }
      if (os === 'macos' && hasBundles(p)) {
        const b = d.bundles!;
        lignes.push({ slug: p.slug, version: p.version, os, format: 'bundles', sha256: b.sha256!, size: b.bytes ?? 0 });
      }
    }
  }
  return lignes;
}

/** Texte exact signé : en-tête puis une ligne par fichier, triées, \n final. */
export function manifestText(lignes: ManifestLine[]): string {
  const corps = lignes
    .map((l) => `${l.slug} ${l.version} ${l.os} ${l.format} ${l.sha256} ${Math.max(0, Math.floor(l.size))}`)
    .sort();
  return [MANIFEST_HEADER, ...corps].join('\n') + '\n';
}

/**
 * Manifeste signé pour ces plugins, plus des lignes déjà prêtes (l'app
 * Connect elle-même : lib/connect.ts) ; null sans clé (l'app garde alors les
 * installateurs).
 */
export function signedManifest(plugins: Plugin[], extra: ManifestLine[] = []): SignedManifest | null {
  const k = cleDeSignature();
  if (!k) return null;
  const valides = extra.filter((l) => SLUG_RE.test(l.slug) && VERSION_RE.test(l.version) && SHA256_RE.test(l.sha256));
  const text = manifestText([...manifestLines(plugins), ...valides]);
  const signature = sign('sha256', Buffer.from(text, 'utf8'), k).toString('base64');
  return { format: MANIFEST_HEADER, alg: MANIFEST_ALG, text, signature };
}
