/**
 * POST /api/admin/connect/upload — envoi des installateurs de l'app
 * Groove Knobs Connect vers R2, comme « Envoyer une release » des plugins.
 *
 *  { action: 'preparer', fichiers: [{ name, size }] }
 *    → pour chaque fichier reconnu (GrooveKnobsConnect-x.y.z-macOS.pkg ou
 *      -Windows-Setup.exe) : OS, version, clé R2 <dossier>/<version>/<fichier>
 *      et URL présignée d'envoi (PUT). Le navigateur envoie ensuite directement.
 *
 *  { action: 'verifier', version }
 *    → ce qui est réellement dans R2 pour cette version, OS par OS.
 *
 * Admin authentifié requis. Rien n'est publié ici : l'onglet Connect reporte
 * la version et les fichiers dans son brouillon, et « Enregistrer » les sert.
 */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { SESSION_COOKIE, verifyToken } from '@/lib/auth';
import { CONNECT_DEFAULT_FOLDER, VERSION_RE, getConnectSettings } from '@/lib/connect';
import type { OS } from '@/lib/plugins';
import { UPLOAD_MAX_OCTETS, objectSize, presignUpload, r2Configured, testEcriture } from '@/lib/r2';
import { alerter, empreinteIP, ipClient, journaliser } from '@/lib/adminSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Noms produits par scripts/make_connect_installer_mac.sh et GrooveKnobsConnect.iss. */
const MOTIF = /^GrooveKnobsConnect-(\d+\.\d+\.\d+)-(macOS\.pkg|Windows-Setup\.exe)$/;
const NOM: Record<OS, (v: string) => string> = {
  macos: (v) => `GrooveKnobsConnect-${v}-macOS.pkg`,
  windows: (v) => `GrooveKnobsConnect-${v}-Windows-Setup.exe`,
};

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('preparer'),
    fichiers: z
      .array(z.object({ name: z.string().trim().min(1).max(200), size: z.number().int().nonnegative() }))
      .min(1)
      .max(4),
  }),
  z.object({ action: z.literal('verifier'), version: z.string().regex(VERSION_RE) }),
]);

export async function POST(req: Request) {
  if (!(await verifyToken(cookies().get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ ok: false, error: 'Non autorisé' }, { status: 401 });
  }
  if (!r2Configured) {
    return NextResponse.json({ ok: false, error: 'R2 non configuré sur le serveur' }, { status: 503 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Requête invalide' }, { status: 400 });

  const settings = await getConnectSettings();
  const dossier = settings.folder.replace(/^\/+|\/+$/g, '') || CONNECT_DEFAULT_FOLDER;

  if (parsed.data.action === 'verifier') {
    const v = parsed.data.version;
    const fichiers = {} as Record<OS, { file: string; bytes: number | null }>;
    for (const os of ['macos', 'windows'] as OS[]) {
      fichiers[os] = { file: NOM[os](v), bytes: await objectSize(`${dossier}/${v}/${NOM[os](v)}`) };
    }
    return NextResponse.json({ ok: true, version: v, fichiers });
  }

  // Le jeton doit pouvoir écrire : sinon le navigateur ne verrait qu'un blocage CORS.
  const essai = await testEcriture(dossier);
  if (!essai.ok) return NextResponse.json({ ok: false, error: essai.erreur }, { status: 502 });

  const fichiers = await Promise.all(
    parsed.data.fichiers.map(async (f) => {
      const m = f.name.trim().match(MOTIF);
      if (!m) {
        return { name: f.name, ok: false as const, raison: 'Nom non reconnu : GrooveKnobsConnect-x.y.z-macOS.pkg ou -Windows-Setup.exe' };
      }
      if (f.size < 1024 || f.size > UPLOAD_MAX_OCTETS) {
        return { name: f.name, ok: false as const, raison: 'Taille hors limites (1 Ko à 600 Mo)' };
      }
      const os: OS = m[2] === 'macOS.pkg' ? 'macos' : 'windows';
      const key = `${dossier}/${m[1]}/${f.name.trim()}`;
      // Même garde-fou que les plugins : pas de remplacement d'un fichier déjà servi.
      if ((await objectSize(key)) != null) {
        return { name: f.name, ok: false as const, raison: 'Déjà dans R2 : pas de remplacement depuis l’admin' };
      }
      const url = await presignUpload(key, f.size);
      if (!url) return { name: f.name, ok: false as const, raison: 'Signature impossible' };
      return { name: f.name, ok: true as const, os, version: m[1], key, url };
    }),
  );
  const acceptes = fichiers.filter((f) => f.ok).map((f) => f.key as string);
  if (acceptes.length) {
    await journaliser('upload', await empreinteIP(ipClient(req)), { cles: acceptes });
    await alerter(
      `Envoi de ${acceptes.length} fichier${acceptes.length > 1 ? 's' : ''} Connect vers R2`,
      ['L’admin a ouvert l’envoi de ces fichiers dans le bucket :', ...acceptes.map((k) => `  - ${k}`)],
      req,
    );
  }
  return NextResponse.json({ ok: true, fichiers });
}
