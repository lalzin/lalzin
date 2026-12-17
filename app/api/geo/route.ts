import { NextResponse } from 'next/server';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

/**
 * Pays du visiteur, déduit de son adresse IP par Vercel (en-tête
 * `x-vercel-ip-country`). Sert uniquement à proposer la langue au premier
 * passage : rien n'est enregistré, ni l'adresse IP ni le pays.
 */
export function GET(req: Request) {
  const country = req.headers.get('x-vercel-ip-country');
  return NextResponse.json(
    { country: country && /^[A-Z]{2}$/.test(country) ? country : null },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
