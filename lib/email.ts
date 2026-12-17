/**
 * ════════════════════════════════════════════════════════════════════
 *  ENVOI DES EMAILS — Resend (serveur uniquement)
 * ════════════════════════════════════════════════════════════════════
 *  - email transactionnel contenant les liens de téléchargement ;
 *  - ajout à l'audience newsletter UNIQUEMENT si la case a été cochée.
 * ════════════════════════════════════════════════════════════════════
 */
import { Resend } from 'resend';
import { render } from '@react-email/components';
import DownloadEmail, { downloadEmailText, type DownloadEmailProps } from '@/components/email/DownloadEmail';
import type { BaseLang as Lang } from './locales';

const API_KEY = process.env.RESEND_API_KEY;
const AUDIENCE_ID = process.env.RESEND_AUDIENCE_ID;

export const emailConfigured = Boolean(API_KEY);

export const FROM = 'LALZIN <downloads@lalzin.com>';

const SUBJECT: Record<Lang, string> = {
  fr: 'Tes plugins Groove Knobs',
  en: 'Your Groove Knobs plugins',
};

let cached: Resend | null = null;
function client(): Resend | null {
  if (!API_KEY) return null;
  if (!cached) cached = new Resend(API_KEY);
  return cached;
}

export type SendResult = { ok: true } | { ok: false; reason: string };

/** Dernière erreur d'envoi, lisible depuis le diagnostic de l'admin. */
let lastError: { at: string; reason: string } | null = null;
export const lastSendError = () => lastError;

/**
 * Envoie l'email de téléchargement.
 * La raison d'un échec est journalisée (visible dans les logs Vercel) et
 * conservée pour le diagnostic de l'admin : sans ça, une erreur Resend
 * — domaine non vérifié, par exemple — reste totalement invisible.
 */
export async function sendDownloadEmail(
  to: string,
  replyTo: string,
  props: DownloadEmailProps,
): Promise<SendResult> {
  const resend = client();
  if (!resend) return { ok: false, reason: 'RESEND_API_KEY absente' };

  const fail = (reason: string): SendResult => {
    lastError = { at: new Date().toISOString(), reason };
    console.error('[plugins] envoi email échoué :', reason);
    return { ok: false, reason };
  };

  try {
    // Le HTML est rendu ici, et non via la prop `react` du SDK : celui-ci
    // charge @react-email/render par import dynamique, que le bundler ne
    // résout pas en production (render devient undefined → TypeError).
    const html = await render(DownloadEmail(props));

    const { error } = await resend.emails.send({
      from: FROM,
      to,
      replyTo,
      subject: SUBJECT[props.lang],
      html,
      text: downloadEmailText(props),
    });
    if (error) return fail(`${error.name ?? 'erreur'} : ${error.message ?? 'inconnue'}`);
    lastError = null;
    return { ok: true };
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'exception inconnue');
  }
}

/**
 * Ajoute le contact à l'audience newsletter (opt-in explicite uniquement).
 * Ne fait jamais échouer la demande de téléchargement.
 */
export async function addToAudience(email: string): Promise<void> {
  const resend = client();
  if (!resend || !AUDIENCE_ID) return;
  try {
    await resend.contacts.create({ email, audienceId: AUDIENCE_ID, unsubscribed: false });
  } catch {
    /* silencieux : l'inscription newsletter ne doit pas bloquer le téléchargement */
  }
}

/* ------------------------------------------------ Groove Knobs Connect */
const CONNECT_SUBJECT: Record<Lang, string> = {
  fr: 'Ton code Groove Knobs Connect',
  en: 'Your Groove Knobs Connect code',
};

const CONNECT_TEXT: Record<Lang, { intro: string; validity: string; ignore: string }> = {
  fr: {
    intro: 'Voici ton code pour vérifier ton adresse dans Groove Knobs Connect :',
    validity: 'Il est valable 15 minutes.',
    ignore: 'Tu n’as rien demandé ? Ignore simplement cet email : sans le code, rien ne se passe.',
  },
  en: {
    intro: 'Here is your code to verify your address in Groove Knobs Connect:',
    validity: 'It is valid for 15 minutes.',
    ignore: 'Didn’t ask for it? Just ignore this email: without the code, nothing happens.',
  },
};

/**
 * Envoie le code à 6 chiffres de l'app Connect (vérification unique de l'adresse). Email volontairement
 * simple (texte + HTML minimal) : il doit arriver vite et se lire partout.
 */
export async function sendConnectCode(to: string, code: string, lang: Lang): Promise<SendResult> {
  const resend = client();
  if (!resend) return { ok: false, reason: 'RESEND_API_KEY absente' };
  const tx = CONNECT_TEXT[lang];
  // Le code ne contient que des chiffres : rien à échapper.
  const html = `<!doctype html><html lang="${lang}"><body style="margin:0;padding:32px 16px;background:#1F0E1A;font-family:Helvetica,Arial,sans-serif;color:#F5E8CF">
<div style="max-width:440px;margin:0 auto;text-align:center">
<p style="font-size:13px;letter-spacing:3px;text-transform:uppercase;color:#E9AE3E;margin:0 0 24px">Groove Knobs Connect</p>
<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${tx.intro}</p>
<p style="font-size:40px;font-weight:bold;letter-spacing:10px;margin:0 0 20px;color:#ffffff">${code}</p>
<p style="font-size:14px;color:#F5E8CFaa;margin:0 0 28px">${tx.validity}</p>
<p style="font-size:12px;line-height:1.5;color:#F5E8CF80;margin:0">${tx.ignore}</p>
</div></body></html>`;
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to,
      subject: CONNECT_SUBJECT[lang],
      html,
      text: `${tx.intro}\n\n${code}\n\n${tx.validity}\n\n${tx.ignore}\n`,
    });
    if (error) {
      const reason = `${error.name ?? 'erreur'} : ${error.message ?? 'inconnue'}`;
      lastError = { at: new Date().toISOString(), reason };
      console.error('[connect] envoi du code échoué :', reason);
      return { ok: false, reason };
    }
    return { ok: true };
  } catch (e) {
    const reason = e instanceof Error ? e.message : 'exception inconnue';
    lastError = { at: new Date().toISOString(), reason };
    console.error('[connect] envoi du code échoué :', reason);
    return { ok: false, reason };
  }
}
