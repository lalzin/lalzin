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
 *                     "changelog": [ { "version", "date", "notes": [...] } ] } ] }
 *
 *  Contrat partagé avec l'app (JUCE) : ne pas en changer la forme.
 * ════════════════════════════════════════════════════════════════════
 */
import { NextResponse } from 'next/server';
import { buildCatalog } from '@/lib/connect';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const lang = new URL(req.url).searchParams.get('lang') === 'en' ? 'en' : 'fr';
  const catalog = await buildCatalog(lang);
  return NextResponse.json(catalog, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600',
    },
  });
}
