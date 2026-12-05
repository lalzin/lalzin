/**
 * ════════════════════════════════════════════════════════════════════
 *  GARDE-FOUS DE L'ADMIN
 * ════════════════════════════════════════════════════════════════════
 *  - Verrouillage anti brute force : 5 échecs en 15 min bloquent l'IP
 *    15 min ; 20 échecs en 1 h, toutes IP confondues, bloquent la
 *    connexion pour tout le monde pendant 1 h (attaque distribuée).
 *  - Journal (table admin_events) : connexions, échecs, envois R2,
 *    publications. IP hachées, jamais en clair.
 *  - Alertes e-mail, seulement quand il y a un risque : connexion depuis
 *    une adresse jamais vue en 90 jours, verrouillage, envoi de fichiers
 *    vers R2. Un intrus ne peut pas les empêcher : tu es prévenu, tu
 *    changes le mot de passe, toutes les sessions tombent.
 *
 *  Sans Supabase, les compteurs tombent en mémoire (par instance) : moins
 *  solide, mais jamais sans limite.
 * ════════════════════════════════════════════════════════════════════
 */
import { Resend } from 'resend';
import { supabaseServer } from './supabase';
import { hashIP } from './downloadToken';
import { legal } from './legal';

export type AdminEvent = 'login_ok' | 'login_fail' | 'lockout' | 'upload' | 'publish' | 'newsletter';

const TABLE = 'admin_events';
export const ECHECS_PAR_IP = 5;
const FENETRE_IP_MIN = 15;
export const ECHECS_GLOBAL = 20;
const FENETRE_GLOBALE_MIN = 60;

/** IP du client derrière le proxy Vercel. */
export function ipClient(req: Request): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  return fwd?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || null;
}

export async function empreinteIP(ip: string | null): Promise<string> {
  return ip ? hashIP(ip) : 'inconnue';
}

/* ------------------------------------------------------------ journal */
const memoire: { kind: AdminEvent; ip: string; at: number }[] = [];

export async function journaliser(kind: AdminEvent, ipHash: string, detail?: Record<string, unknown>) {
  memoire.push({ kind, ip: ipHash, at: Date.now() });
  if (memoire.length > 500) memoire.splice(0, memoire.length - 500);
  const sb = supabaseServer();
  if (!sb) return;
  try {
    await sb.from(TABLE).insert({ kind, ip_hash: ipHash, detail: detail ?? null } as never);
  } catch {
    /* le journal ne doit jamais bloquer l'admin */
  }
}

export async function compter(kind: AdminEvent, minutes: number, ipHash?: string): Promise<number> {
  const depuis = Date.now() - minutes * 60_000;
  const sb = supabaseServer();
  if (sb) {
    try {
      let q = sb
        .from(TABLE)
        .select('id', { count: 'exact', head: true })
        .eq('kind', kind)
        .gte('created_at', new Date(depuis).toISOString());
      if (ipHash) q = q.eq('ip_hash', ipHash);
      const { count, error } = await q;
      if (!error && count != null) return count;
    } catch {
      /* repli mémoire */
    }
  }
  return memoire.filter((e) => e.kind === kind && e.at >= depuis && (!ipHash || e.ip === ipHash)).length;
}

/** Minutes de blocage restantes (arrondies), ou 0 si la connexion est permise. */
export async function blocage(ipHash: string): Promise<number> {
  const [parIP, global] = await Promise.all([
    compter('login_fail', FENETRE_IP_MIN, ipHash),
    compter('login_fail', FENETRE_GLOBALE_MIN),
  ]);
  if (global >= ECHECS_GLOBAL) return FENETRE_GLOBALE_MIN;
  if (parIP >= ECHECS_PAR_IP) return FENETRE_IP_MIN;
  return 0;
}

/**
 * Cette adresse s'est-elle déjà connectée avec succès ces 90 derniers jours ?
 * Sans Supabase on ne peut pas le savoir : on répond oui, pour ne pas
 * envoyer une alerte à chaque redémarrage du serveur.
 */
export async function adresseConnue(ipHash: string): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return true;
  try {
    const { count, error } = await sb
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('kind', 'login_ok')
      .eq('ip_hash', ipHash)
      .gte('created_at', new Date(Date.now() - 90 * 24 * 3600_000).toISOString());
    return error ? true : (count ?? 0) > 0;
  } catch {
    return true;
  }
}

/** Ce pas de code TOTP a-t-il déjà servi ? (un code volé ne resservira pas) */
export async function totpDejaUtilise(pas: number): Promise<boolean> {
  const sb = supabaseServer();
  if (!sb) return false;
  try {
    const { count } = await sb
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('kind', 'login_ok')
      .eq('detail->>pas', String(pas));
    return (count ?? 0) > 0;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------- alertes */
const API_KEY = process.env.RESEND_API_KEY;
export const DESTINATAIRE = process.env.ADMIN_ALERT_EMAIL || legal.editeur.email;

/** E-mail d'alerte, texte brut. N'échoue jamais bruyamment. */
export async function alerter(sujet: string, lignes: string[], req?: Request) {
  if (!API_KEY) return;
  const contexte = req
    ? [
        '',
        `Heure : ${new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}`,
        `IP : ${ipClient(req) ?? 'inconnue'}`,
        `Navigateur : ${req.headers.get('user-agent') ?? 'inconnu'}`,
      ]
    : [];
  try {
    await new Resend(API_KEY).emails.send({
      from: 'LALZIN Admin <downloads@lalzin.com>',
      to: DESTINATAIRE,
      subject: `[Admin LALZIN] ${sujet}`,
      text: [
        ...lignes,
        ...contexte,
        '',
        'Si ce n’est pas toi : change le mot de passe admin (npm run set-admin) et mets à jour',
        'ADMIN_PASSWORD_HASH sur Vercel. Toutes les sessions ouvertes tombent aussitôt.',
      ].join('\n'),
    });
  } catch {
    /* une alerte ratée ne doit pas casser l'action */
  }
}
