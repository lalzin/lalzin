/**
 * E-mail promotionnel (newsletter) : nouveau morceau, nouveau plugin ou
 * mise à jour majeure. Même charte que l'e-mail de téléchargement.
 *
 * Bilingue dans un seul envoi : l'audience Resend ne connaît pas la langue
 * des abonnés. Le français d'abord, l'anglais dessous (s'il est rempli).
 * Le lien de désinscription est inséré par Resend à l'envoi.
 */
import { Body, Button, Container, Head, Hr, Html, Img, Link, Preview, Section, Text } from '@react-email/components';

export type NewsletterKind = 'morceau' | 'plugin' | 'maj';

export type NewsletterBloc = { title: string; body: string; cta: string };

export type NewsletterProps = {
  kind: NewsletterKind;
  preview: string;
  fr: NewsletterBloc;
  /** null : envoi en français seulement. */
  en: NewsletterBloc | null;
  /** URL absolue (JPEG ou PNG de préférence). */
  image: string | null;
  href: string;
  siteUrl: string;
  /** Lien de désinscription (variable Resend à l'envoi réel). */
  unsubscribeUrl: string;
};

const NIGHT = '#160912';
const NIGHT_SOFT = '#2C1726';
const CREAM = '#F5E8CF';
const GOLD = '#E9AE3E';
const MAGENTA = '#E8487E';
const CORAL = '#EE6C3A';

export const KIND_LABEL: Record<NewsletterKind, { fr: string; en: string }> = {
  morceau: { fr: 'Nouveau morceau', en: 'New track' },
  plugin: { fr: 'Nouveau plugin', en: 'New plugin' },
  maj: { fr: 'Mise à jour majeure', en: 'Major update' },
};

const paragraphes = (s: string) =>
  s
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

function Bloc({ bloc, kicker, href }: { bloc: NewsletterBloc; kicker: string; href: string }) {
  return (
    <>
      <Text style={{ color: GOLD, fontSize: '11px', letterSpacing: '2px', textTransform: 'uppercase', margin: '0 0 6px' }}>
        {kicker}
      </Text>
      <Text style={{ color: CREAM, fontSize: '24px', fontWeight: 800, lineHeight: '30px', margin: '0 0 14px' }}>
        {bloc.title}
      </Text>
      {paragraphes(bloc.body).map((p, i) => (
        <Text key={i} style={{ color: `${CREAM}cc`, fontSize: '15px', lineHeight: '24px', margin: '0 0 14px', whiteSpace: 'pre-line' }}>
          {p}
        </Text>
      ))}
      {bloc.cta && href && (
        <Button
          href={href}
          style={{
            display: 'block',
            backgroundColor: MAGENTA,
            backgroundImage: `linear-gradient(90deg, ${MAGENTA}, ${CORAL})`,
            color: NIGHT,
            fontSize: '15px',
            fontWeight: 700,
            textAlign: 'center',
            borderRadius: '999px',
            padding: '14px 20px',
            margin: '8px 0 0',
          }}
        >
          {bloc.cta}
        </Button>
      )}
    </>
  );
}

export default function NewsletterEmail({ kind, preview, fr, en, image, href, siteUrl, unsubscribeUrl }: NewsletterProps) {
  const label = KIND_LABEL[kind];
  return (
    <Html lang="fr">
      <Head />
      {preview && <Preview>{preview}</Preview>}
      <Body style={{ backgroundColor: NIGHT, margin: 0, padding: '24px 0', fontFamily: 'Helvetica, Arial, sans-serif' }}>
        <Container style={{ maxWidth: '560px', margin: '0 auto', padding: '0 16px' }}>
          <Text style={{ color: CREAM, fontSize: '26px', fontWeight: 800, margin: '0 0 24px' }}>LALZIN</Text>

          <Section style={{ backgroundColor: NIGHT_SOFT, borderRadius: '18px', padding: '18px' }}>
            {image && (
              <Link href={href || siteUrl}>
                <Img
                  src={image}
                  alt={fr.title}
                  width="524"
                  style={{ width: '100%', height: 'auto', borderRadius: '12px', marginBottom: '18px' }}
                />
              </Link>
            )}
            <Bloc bloc={fr} kicker={label.fr} href={href} />
          </Section>

          {en && (
            <Section style={{ padding: '26px 18px 0' }}>
              <Text style={{ color: `${CREAM}66`, fontSize: '11px', letterSpacing: '2px', textTransform: 'uppercase', margin: '0 0 14px' }}>
                In English
              </Text>
              <Bloc bloc={en} kicker={label.en} href={href} />
            </Section>
          )}

          <Hr style={{ borderColor: `${CREAM}1f`, margin: '32px 0 16px' }} />
          <Text style={{ color: `${CREAM}66`, fontSize: '12px', lineHeight: '19px', margin: 0 }}>
            Tu reçois cet e-mail parce que tu t’es inscrit à la newsletter sur{' '}
            <Link href={siteUrl} style={{ color: `${CREAM}99` }}>
              lalzin.com
            </Link>
            . You are getting this email because you subscribed on lalzin.com.
          </Text>
          <Text style={{ color: `${CREAM}66`, fontSize: '12px', margin: '10px 0 0' }}>
            <Link href={unsubscribeUrl} style={{ color: `${CREAM}99`, textDecoration: 'underline' }}>
              Se désinscrire / Unsubscribe
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export function newsletterText({ kind, fr, en, href, unsubscribeUrl }: NewsletterProps): string {
  const l = KIND_LABEL[kind];
  const bloc = (b: NewsletterBloc, k: string) => [k.toUpperCase(), b.title, '', b.body, '', b.cta && href ? `${b.cta} : ${href}` : ''];
  return [
    ...bloc(fr, l.fr),
    ...(en ? ['', '----', '', ...bloc(en, l.en)] : []),
    '',
    `Se désinscrire / Unsubscribe : ${unsubscribeUrl}`,
  ].join('\n');
}
