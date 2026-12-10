/**
 * ════════════════════════════════════════════════════════════════════
 *  GET /api/connect/catalog?lang=fr|en — catalogue lu par l'app Connect
 * ════════════════════════════════════════════════════════════════════
 *  Plugins publiés ayant un installateur, avec leurs noms de produits
 *  installés (bundles) et leurs notes de version (onglet Connect de
 *  /admin). Le bloc « connect » annonce la version de l'app elle-même.
 *
 *    { "updated": "AAAA-MM-JJ",
 *      "connect": { "version": "0.1.0", "macos": true, "windows": false },
 *      "plugins": [ { "slug", "name", "version", "tagline", "page",
 *                     "os": { "macos", "windows" }, "bundles": [...],
 *                     "bundle"?: { "os": "macos", "format": "bundles",
 *                                  "file", "sha256", "size" },
 *                     "installers"?: { "macos"?: { "sha256", "size" }, "windows"?: … },
 *                     "changelog": [ { "version", "date", "notes": [...] } ] } ],
 *      "manifest"?: { "format": "gk-connect-manifest 1",
 *                     "alg": "RSASSA-PKCS1-v1_5-SHA256",
 *                     "text": "…", "signature": "<base64>" } }
 *
 *  « bundle » et « installers » sont informatifs : l'app ne se fie qu'au
 *  manifeste signé (lib/connectManifest.ts), absent sans CONNECT_MANIFEST_KEY.
 *  Mise en cache 60 s seulement : le manifeste doit suivre de près les
 *  fichiers servis par /api/connect/download (sinon l'app refuse l'empreinte).
 *
 *  Contrat partagé avec l'app (JUCE) : on peut ajouter des champs, jamais
 *  changer ceux qui existent.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { isConnectEnabled } from '@/lib/pluginConfig';
import { buildCatalog } from '@/lib/connect';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  if (!(await isConnectEnabled())) {
    return NextResponse.json({ ok: false, error: 'disabled' }, { status: 404 });
  }
  const lang = new URL(req.url).searchParams.get('lang') === 'en' ? 'en' : 'fr';
  const catalog = await buildCatalog(lang);
  return NextResponse.json(catalog, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=60',
    },
  });
}
