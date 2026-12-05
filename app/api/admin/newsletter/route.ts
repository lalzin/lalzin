/**
 * Newsletter (e-mails promotionnels), admin authentifié requis.
 *
 * GET  → état : Resend configuré, nombre d'abonnés actifs dans l'audience,
 *        sources de pré-remplissage (sorties, plugins), derniers envois.
 * POST { action: 'apercu' }  → HTML rendu, pour l'aperçu
 * POST { action: 'test' }    → envoi à l'adresse d'alerte de l'admin seulement
 * POST { action: 'envoyer' } → Broadcast Resend vers toute l'audience
 *
 * Seuls les contacts de l'audience (case newsletter cochée) reçoivent l'envoi,
 * et Resend écarte ceux qui se sont désinscrits. Garde-fous : un envoi au
 * plus toutes les 10 minutes, journal + e-mail d'alerte à chaque envoi.
 */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { Resend } from 'resend';
import { render } from '@react-email/components';
import { z } from 'zod';
import { SESSION_COOKIE, verifyToken } from '@/lib/auth';
import { DESTINATAIRE, alerter, compter, empreinteIP, ipClient, journaliser } from '@/lib/adminSecurity';
import NewsletterEmail, { KIND_LABEL, newsletterText, type NewsletterProps } from '@/components/email/NewsletterEmail';
import { getContent } from '@/lib/serverContent';
import { getPluginConfig } from '@/lib/pluginConfig';
import { merge } from '@/lib/pluginMerge';
import { EDITABLES } from '@/lib/pluginUpload';
import { isSuite, pluginEmailImage, suiteImage } from '@/lib/plugins';
import { siteOrigin } from '@/app/api/plugins/shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const API_KEY = process.env.RESEND_API_KEY;
const AUDIENCE_ID = process.env.RESEND_AUDIENCE_ID;
const FROM = 'LALZIN <news@lalzin.com>';
const PREFIXE_NOM = 'Admin · ';
const DELAI_MIN = 10;

const nonAutorise = () => NextResponse.json({ ok: false, error: 'Non autorisé' }, { status: 401 });
const session = () => verifyToken(cookies().get(SESSION_COOKIE)?.value);

/** Rend absolue une URL relative au site (/images/...). */
const absolue = (u: string, origin: string) => (u.startsWith('/') ? `${origin}${u}` : u);

async function abonnesActifs(resend: Resend): Promise<number | null> {
  if (!AUDIENCE_ID) return null;
  let total = 0;
  let after: string | undefined;
  for (let page = 0; page < 50; page++) {
    const { data, error } = await resend.contacts.list({ segmentId: AUDIENCE_ID, limit: 100, ...(after ? { after } : {}) });
    if (error || !data) return null;
    total += data.data.filter((c) => !c.unsubscribed).length;
    if (!data.has_more || data.data.length === 0) break;
    after = data.data[data.data.length - 1].id;
  }
  return total;
}

export async function GET(req: Request) {
  if (!(await session())) return nonAutorise();
  const origin = siteOrigin(req);

  const [content, config] = await Promise.all([getContent(), getPluginConfig()]);
  const releases = content.releases.map((r) => ({
    id: r.id,
    title: r.title,
    type: r.type,
    presave: Boolean(r.presave),
    image: r.cover ? absolue(r.cover, origin) : '',
    href: r.href,
  }));
  const plugins = EDITABLES.map((base) => {
    const p = merge(base, config.bySlug[base.slug]);
    return {
      slug: p.slug,
      name: p.name,
      version: p.version,
      tagline: p.tagline,
      image: absolue(isSuite(p.slug) ? suiteImage('suite/og-email.jpg') : pluginEmailImage(p.slug), origin),
      href: `${origin}/plugins/${p.slug}`,
    };
  });

  let abonnes: number | null = null;
  let historique: { id: string; name: string; status: string; sent_at: string | null; created_at: string }[] = [];
  let erreur: string | null = null;
  if (API_KEY) {
    const resend = new Resend(API_KEY);
    try {
      abonnes = await abonnesActifs(resend);
      const { data } = await resend.broadcasts.list({ limit: 20 });
      historique = (data?.data ?? [])
        .filter((b) => b.name?.startsWith(PREFIXE_NOM))
        .slice(0, 8)
        .map((b) => ({ id: b.id, name: b.name.slice(PREFIXE_NOM.length), status: b.status, sent_at: b.sent_at, created_at: b.created_at }));
    } catch (e) {
      erreur = e instanceof Error ? e.message : 'Resend injoignable';
    }
  }

  return NextResponse.json({
    ok: true,
    services: { resend: Boolean(API_KEY), audience: Boolean(AUDIENCE_ID) },
    abonnes,
    erreur,
    destinataireTest: DESTINATAIRE,
    releases,
    plugins,
    historique,
  });
}

const Bloc = z.object({
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().max(5000),
  cta: z.string().trim().max(60),
});
const Brouillon = z.object({
  kind: z.enum(['morceau', 'plugin', 'maj']),
  subject: z.string().trim().min(3).max(150),
  preview: z.string().trim().max(200).default(''),
  fr: Bloc,
  en: Bloc.nullable(),
  image: z.string().trim().max(500).default(''),
  href: z.string().trim().max(500).default(''),
});
const Requete = z.object({
  action: z.enum(['apercu', 'test', 'envoyer']),
  brouillon: Brouillon,
});

export async function POST(req: Request) {
  if (!(await session())) return nonAutorise();

  const parsed = Requete.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Brouillon incomplet : objet, titre FR et texte requis.' }, { status: 400 });
  }
  const { action, brouillon: b } = parsed.data;
  const origin = siteOrigin(req);

  const href = b.href ? absolue(b.href, origin) : '';
  if (href && !/^https:\/\//.test(href)) {
    return NextResponse.json({ ok: false, error: 'Le lien du bouton doit commencer par https://' }, { status: 400 });
  }
  const image = b.image ? absolue(b.image, origin) : null;
  if (image && !/^https:\/\//.test(image)) {
    return NextResponse.json({ ok: false, error: 'L’image doit être une adresse https:// ou un chemin du site (/images/...)' }, { status: 400 });
  }

  const props = (unsubscribeUrl: string): NewsletterProps => ({
    kind: b.kind,
    preview: b.preview,
    fr: b.fr,
    en: b.en,
    image,
    href,
    siteUrl: origin,
    unsubscribeUrl,
  });

  if (action === 'apercu') {
    const html = await render(NewsletterEmail(props(`${origin}/confidentialite`)));
    return NextResponse.json({ ok: true, html });
  }

  if (!API_KEY) return NextResponse.json({ ok: false, error: 'RESEND_API_KEY absente' }, { status: 503 });
  const resend = new Resend(API_KEY);

  if (action === 'test') {
    const p = props(`${origin}/confidentialite`);
    const { error } = await resend.emails.send({
      from: FROM,
      to: DESTINATAIRE,
      subject: `[Test] ${b.subject}`,
      html: await render(NewsletterEmail(p)),
      text: newsletterText(p),
    });
    if (error) return NextResponse.json({ ok: false, error: `Resend : ${error.message}` }, { status: 502 });
    return NextResponse.json({ ok: true, message: `Test envoyé à ${DESTINATAIRE}` });
  }

  // action === 'envoyer'
  if (!AUDIENCE_ID) return NextResponse.json({ ok: false, error: 'RESEND_AUDIENCE_ID absente' }, { status: 503 });
  if ((await compter('newsletter', DELAI_MIN)) > 0) {
    return NextResponse.json(
      { ok: false, error: `Une newsletter est déjà partie il y a moins de ${DELAI_MIN} min.` },
      { status: 429 },
    );
  }

  const p = props('{{{RESEND_UNSUBSCRIBE_URL}}}');
  const { data, error } = await resend.broadcasts.create({
    segmentId: AUDIENCE_ID,
    name: `${PREFIXE_NOM}${KIND_LABEL[b.kind].fr} · ${b.fr.title}`.slice(0, 200),
    from: FROM,
    replyTo: DESTINATAIRE,
    subject: b.subject,
    previewText: b.preview || undefined,
    html: await render(NewsletterEmail(p)),
    text: newsletterText(p),
    send: true,
  });
  if (error || !data) {
    return NextResponse.json({ ok: false, error: `Resend : ${error?.message ?? 'envoi refusé'}` }, { status: 502 });
  }

  const ipHash = await empreinteIP(ipClient(req));
  await journaliser('newsletter', ipHash, { id: data.id, kind: b.kind, subject: b.subject });
  await alerter(
    'Newsletter envoyée',
    [`Une newsletter vient de partir à toute l’audience : « ${b.subject} ».`, `Broadcast Resend : ${data.id}`],
    req,
  );

  return NextResponse.json({ ok: true, message: 'Newsletter en cours d’envoi' });
}
