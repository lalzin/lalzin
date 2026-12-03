/**
 * POST /api/admin/plugins/upload — envoi des installateurs vers R2.
 *
 *  { action: 'preparer', fichiers: [{ name, size }] }
 *    → pour chaque fichier reconnu : plugin, OS, version, clé R2 et URL
 *      présignée d'envoi (PUT). Le navigateur envoie ensuite le fichier
 *      directement à R2.
 *
 *  { action: 'verifier', cibles: [{ slug, version }] }
 *    → ce qui est réellement dans R2 pour cette version, OS par OS
 *      (nom du fichier attendu et taille, null s'il manque).
 *
 * Admin authentifié requis. Rien n'est publié ici : l'admin reporte les
 * versions dans son brouillon, et c'est le bouton Publier qui les met en ligne.
 */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { SESSION_COOKIE, verifyToken } from '@/lib/auth';
import { getPluginConfig } from '@/lib/pluginConfig';
import { merge } from '@/lib/pluginMerge';
import { EDITABLES, prefixe, reconnaitre } from '@/lib/pluginUpload';
import { r2Folder, type OS, type Plugin } from '@/lib/plugins';
import { objectSize, presignUpload, r2Configured } from '@/lib/r2';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const VERSION = /^\d+\.\d+\.\d+$/;

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('preparer'),
    fichiers: z
      .array(z.object({ name: z.string().trim().min(1).max(200), size: z.number().int().nonnegative() }))
      .min(1)
      .max(40),
  }),
  z.object({
    action: z.literal('verifier'),
    cibles: z
      .array(z.object({ slug: z.string().trim().min(1).max(60), version: z.string().regex(VERSION) }))
      .min(1)
      .max(20),
  }),
]);

/** Dossier R2 de l'élément : celui réglé dans l'admin, sinon le défaut. */
async function dossiers(): Promise<(p: Plugin) => string> {
  const config = await getPluginConfig();
  return (p) => r2Folder(merge(p, config.bySlug[p.slug]));
}

const NOM_OS: Record<OS, (prefixe: string, version: string) => string> = {
  macos: (n, v) => `${n}-${v}-macOS.pkg`,
  windows: (n, v) => `${n}-${v}-Windows-Setup.exe`,
};

export async function POST(req: Request) {
  const session = await verifyToken(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return NextResponse.json({ ok: false, error: 'Non autorisé' }, { status: 401 });
  if (!r2Configured) {
    return NextResponse.json({ ok: false, error: 'R2 non configuré sur le serveur' }, { status: 503 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Requête invalide' }, { status: 400 });
  const dossier = await dossiers();

  if (parsed.data.action === 'preparer') {
    const fichiers = await Promise.all(
      parsed.data.fichiers.map(async (f) => {
        const r = reconnaitre(f.name);
        if (!r) return { name: f.name, ok: false as const, raison: 'Nom non reconnu' };
        const p = EDITABLES.find((e) => e.slug === r.slug) as Plugin;
        const key = `${dossier(p)}/${r.version}/${f.name.trim()}`;
        const url = await presignUpload(key);
        if (!url) return { name: f.name, ok: false as const, raison: 'Signature impossible' };
        return { name: f.name, ok: true as const, ...r, key, url };
      }),
    );
    return NextResponse.json({ ok: true, fichiers });
  }

  const resultats = await Promise.all(
    parsed.data.cibles.map(async ({ slug, version }) => {
      const p = EDITABLES.find((e) => e.slug === slug);
      const n = p && prefixe(p);
      if (!p || !n) return { slug, version, fichiers: null };
      const fichiers = {} as Record<OS, { file: string; key: string; bytes: number | null }>;
      for (const os of ['macos', 'windows'] as OS[]) {
        const file = NOM_OS[os](n, version);
        const key = `${dossier(p)}/${version}/${file}`;
        fichiers[os] = { file, key, bytes: await objectSize(key) };
      }
      return { slug, version, fichiers };
    }),
  );
  return NextResponse.json({ ok: true, resultats });
}
