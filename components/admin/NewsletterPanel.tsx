'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, Loader2, Mail, RefreshCw, Send, SlidersHorizontal, Users } from 'lucide-react';
import { Card } from '@/components/admin/fields';

type Kind = 'morceau' | 'plugin' | 'maj';
type Bloc = { title: string; body: string; cta: string };
type Brouillon = {
  kind: Kind;
  subject: string;
  preview: string;
  fr: Bloc;
  en: Bloc | null;
  image: string;
  href: string;
};
type ReleaseSrc = { id: string; title: string; type: string; presave: boolean; image: string; href: string };
type PluginSrc = { slug: string; name: string; version: string; tagline: { fr: string; en: string }; image: string; href: string };
type Data = {
  services: { resend: boolean; audience: boolean };
  abonnes: number | null;
  erreur: string | null;
  destinataireTest: string;
  releases: ReleaseSrc[];
  plugins: PluginSrc[];
  historique: { id: string; name: string; status: string; sent_at: string | null; created_at: string }[];
};

const inputCls =
  'w-full rounded-xl border border-cream/15 bg-night-deep/60 px-3 py-2 text-sm text-cream placeholder:text-cream/25 focus:border-gold focus:outline-none';

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-cream/45">{children}</span>;
}

const VIDE: Brouillon = {
  kind: 'morceau',
  subject: '',
  preview: '',
  fr: { title: '', body: '', cta: '' },
  en: null,
  image: '',
  href: '',
};

const TYPE_FR: Record<string, string> = { Single: 'single', EP: 'EP', Album: 'album', Remix: 'remix' };
const TYPE_EN: Record<string, string> = { Single: 'single', EP: 'EP', Album: 'album', Remix: 'remix' };

/** Textes de départ, à retoucher avant l'envoi. */
function depuisMorceau(r: ReleaseSrc): Brouillon {
  const tf = TYPE_FR[r.type] ?? 'morceau';
  const te = TYPE_EN[r.type] ?? 'track';
  return r.presave
    ? {
        kind: 'morceau',
        subject: `${r.title} arrive bientôt`,
        preview: `Pre-save mon nouveau ${tf} dès maintenant.`,
        fr: {
          title: r.title,
          body: `Mon nouveau ${tf} « ${r.title} » sort bientôt.\n\nPre-save-le dès maintenant : il sera dans ta bibliothèque le jour de la sortie.`,
          cta: 'Pre-save',
        },
        en: {
          title: r.title,
          body: `My new ${te} "${r.title}" is coming soon.\n\nPre-save it now and it will be in your library on release day.`,
          cta: 'Pre-save',
        },
        image: r.image,
        href: r.href,
      }
    : {
        kind: 'morceau',
        subject: `Nouveau morceau : ${r.title}`,
        preview: `Mon nouveau ${tf} est sorti.`,
        fr: {
          title: r.title,
          body: `Mon nouveau ${tf} « ${r.title} » est sorti.\n\nMonte le son, et dis-moi ce que tu en penses en répondant à cet e-mail.`,
          cta: 'Écouter',
        },
        en: {
          title: r.title,
          body: `My new ${te} "${r.title}" is out now.\n\nTurn it up, and tell me what you think by replying to this email.`,
          cta: 'Listen',
        },
        image: r.image,
        href: r.href,
      };
}

function depuisPlugin(p: PluginSrc, maj: boolean): Brouillon {
  return maj
    ? {
        kind: 'maj',
        subject: `${p.name} ${p.version} : mise à jour majeure`,
        preview: `Ce qui change dans ${p.name} ${p.version}.`,
        fr: {
          title: `${p.name} ${p.version}`,
          body: `Une nouvelle version de ${p.name} est disponible.\n\nCe qui change : (à compléter)\n\nLa mise à jour est gratuite : redemande le plugin sur le site pour recevoir les nouveaux liens.`,
          cta: 'Récupérer la mise à jour',
        },
        en: {
          title: `${p.name} ${p.version}`,
          body: `A new version of ${p.name} is out.\n\nWhat changes: (to fill in)\n\nThe update is free: request the plugin again on the site to get the new links.`,
          cta: 'Get the update',
        },
        image: p.image,
        href: p.href,
      }
    : {
        kind: 'plugin',
        subject: `Nouveau plugin gratuit : ${p.name}`,
        preview: p.tagline.fr,
        fr: {
          title: p.name,
          body: `${p.tagline.fr}\n\n${p.name} rejoint les Groove Knobs. Gratuit, en VST3 et AU, pour macOS et Windows.`,
          cta: 'Télécharger gratuitement',
        },
        en: {
          title: p.name,
          body: `${p.tagline.en}\n\n${p.name} joins the Groove Knobs. Free, VST3 and AU, for macOS and Windows.`,
          cta: 'Download for free',
        },
        image: p.image,
        href: p.href,
      };
}

const CATEGORIES: { id: 'morceau' | 'plugins'; label: string; icon: typeof Disc3 }[] = [
  { id: 'morceau', label: 'Nouveau morceau', icon: Disc3 },
  { id: 'plugins', label: 'Plugins : nouveau ou mise à jour majeure', icon: SlidersHorizontal },
];

/** Onglet « Newsletter » : rédaction, aperçu, test, puis envoi à l'audience. */
export default function NewsletterPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [b, setB] = useState<Brouillon>(VIDE);
  const [source, setSource] = useState('');
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState<'' | 'test' | 'envoyer'>('');
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [testDe, setTestDe] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const res = await fetch('/api/admin/newsletter', { cache: 'no-store' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setErr(j.error || 'Chargement impossible');
    setData(j as Data);
  }, []);
  useEffect(() => {
    charger();
  }, [charger]);

  const categorie = b.kind === 'morceau' ? 'morceau' : 'plugins';
  const empreinte = useMemo(() => JSON.stringify(b), [b]);
  const testeOk = testDe === empreinte;

  // Aperçu rendu par le serveur (même gabarit que l'envoi), après une pause de frappe.
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    if (!b.fr.title || !b.subject) return setHtml('');
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const res = await fetch('/api/admin/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'apercu', brouillon: b }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok) setHtml(j.html);
    }, 500);
    return () => clearTimeout(timer.current);
  }, [b]);

  const choisirSource = (val: string) => {
    setSource(val);
    if (!data || !val) return;
    const [type, id] = val.split(':');
    if (type === 'r') {
      const r = data.releases.find((x) => x.id === id);
      if (r) setB(depuisMorceau(r));
    } else {
      const p = data.plugins.find((x) => x.slug === id);
      if (p) setB(depuisPlugin(p, b.kind === 'maj'));
    }
  };

  const changerCategorie = (c: 'morceau' | 'plugins') => {
    setSource('');
    setB({ ...VIDE, kind: c === 'morceau' ? 'morceau' : 'plugin' });
  };

  const changerTypePlugin = (maj: boolean) => {
    const [type, id] = source.split(':');
    const p = type === 'p' ? data?.plugins.find((x) => x.slug === id) : undefined;
    setB(p ? depuisPlugin(p, maj) : { ...b, kind: maj ? 'maj' : 'plugin' });
  };

  const setFr = (patch: Partial<Bloc>) => setB({ ...b, fr: { ...b.fr, ...patch } });
  const setEn = (patch: Partial<Bloc>) => b.en && setB({ ...b, en: { ...b.en, ...patch } });

  const action = async (a: 'test' | 'envoyer') => {
    if (a === 'envoyer') {
      const n = data?.abonnes;
      if (!confirm(`Envoyer « ${b.subject} » à ${n ?? 'tous les'} abonné${n === 1 ? '' : 's'} ? Impossible à annuler.`)) return;
    }
    setBusy(a);
    setFlash(null);
    try {
      const res = await fetch('/api/admin/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: a, brouillon: b }),
      });
      const j = await res.json().catch(() => ({}));
      setFlash({ ok: res.ok, text: res.ok ? j.message : j.error || 'Échec' });
      if (res.ok && a === 'test') setTestDe(empreinte);
      if (res.ok && a === 'envoyer') {
        setTestDe(null);
        charger();
      }
    } catch {
      setFlash({ ok: false, text: 'Erreur réseau' });
    } finally {
      setBusy('');
    }
  };

  if (err) return <p className="rounded-2xl border border-coral/30 bg-coral/10 p-4 text-sm text-coral">{err}</p>;
  if (!data)
    return (
      <p className="flex items-center gap-2 text-sm text-cream/50">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Chargement…
      </p>
    );

  const pret = data.services.resend && data.services.audience;
  const complet = b.subject.trim().length >= 3 && b.fr.title.trim() && (!b.en || b.en.title.trim());

  return (
    <div className="space-y-4">
      {/* État */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-gold" aria-hidden />
            <div>
              <div className="font-display text-2xl font-extrabold text-cream">{data.abonnes ?? '?'}</div>
              <div className="text-xs text-cream/50">abonnés actifs dans l’audience Resend (désinscrits exclus)</div>
            </div>
          </div>
          <button onClick={charger} className="inline-flex items-center gap-1.5 rounded-full border border-cream/15 px-3 py-1.5 text-xs text-cream/70 hover:text-cream">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Actualiser
          </button>
        </div>
        {!pret && (
          <p className="rounded-xl border border-coral/30 bg-coral/10 px-3 py-2 text-xs text-coral">
            {!data.services.resend ? 'RESEND_API_KEY absente.' : 'RESEND_AUDIENCE_ID absente.'} L’aperçu marche, pas l’envoi.
          </p>
        )}
        {data.erreur && <p className="text-xs text-coral">Resend : {data.erreur}</p>}
      </Card>

      {/* Catégorie + source */}
      <Card>
        <Label>Catégorie</Label>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => changerCategorie(c.id)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                categorie === c.id ? 'bg-cream text-night' : 'bg-cream/5 text-cream/70 hover:bg-cream/10'
              }`}
            >
              <c.icon className="h-4 w-4" aria-hidden />
              {c.label}
            </button>
          ))}
        </div>

        {categorie === 'plugins' && (
          <div className="flex gap-2">
            {[
              { maj: false, label: 'Nouveau plugin' },
              { maj: true, label: 'Mise à jour majeure' },
            ].map((o) => (
              <button
                key={o.label}
                onClick={() => changerTypePlugin(o.maj)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  (b.kind === 'maj') === o.maj ? 'border-gold text-gold' : 'border-cream/15 text-cream/60 hover:text-cream'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}

        <label className="block">
          <Label>Pré-remplir depuis</Label>
          <select className={inputCls} value={source} onChange={(e) => choisirSource(e.target.value)}>
            <option value="" className="bg-night">
              Choisir {categorie === 'morceau' ? 'une sortie' : 'un plugin'} (les textes restent modifiables)
            </option>
            {categorie === 'morceau'
              ? data.releases.map((r) => (
                  <option key={r.id} value={`r:${r.id}`} className="bg-night">
                    {r.title} · {r.type}
                    {r.presave ? ' · pre-save' : ''}
                  </option>
                ))
              : data.plugins.map((p) => (
                  <option key={p.slug} value={`p:${p.slug}`} className="bg-night">
                    {p.name} · v{p.version}
                  </option>
                ))}
          </select>
        </label>
      </Card>

      {/* Rédaction */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <Label>Objet de l’e-mail</Label>
            <input className={inputCls} value={b.subject} maxLength={150} onChange={(e) => setB({ ...b, subject: e.target.value })} />
          </label>
          <label className="block">
            <Label>Texte d’aperçu (sous l’objet)</Label>
            <input className={inputCls} value={b.preview} maxLength={200} onChange={(e) => setB({ ...b, preview: e.target.value })} />
          </label>
          <label className="block">
            <Label>Image (https:// ou /images/…)</Label>
            <input className={`${inputCls} font-mono`} value={b.image} onChange={(e) => setB({ ...b, image: e.target.value })} />
          </label>
          <label className="block">
            <Label>Lien du bouton</Label>
            <input className={`${inputCls} font-mono`} value={b.href} onChange={(e) => setB({ ...b, href: e.target.value })} />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <BlocEditeur langue="Français" bloc={b.fr} onChange={setFr} />
          {b.en ? (
            <div>
              <BlocEditeur langue="Anglais" bloc={b.en} onChange={setEn} />
              <button onClick={() => setB({ ...b, en: null })} className="mt-2 text-xs text-cream/40 hover:text-coral">
                Retirer l’anglais
              </button>
            </div>
          ) : (
            <button
              onClick={() => setB({ ...b, en: { title: b.fr.title, body: '', cta: '' } })}
              className="rounded-2xl border border-dashed border-cream/20 p-4 text-sm text-cream/60 hover:text-cream"
            >
              + Ajouter la version anglaise (affichée sous le français)
            </button>
          )}
        </div>
        <p className="text-xs text-cream/40">
          Une ligne vide sépare deux paragraphes. Le lien de désinscription est ajouté automatiquement en bas.
        </p>
      </Card>

      {/* Aperçu */}
      <Card>
        <Label>Aperçu</Label>
        {html ? (
          <iframe title="Aperçu de la newsletter" srcDoc={html} sandbox="" className="h-[640px] w-full rounded-xl border border-cream/10 bg-night" />
        ) : (
          <p className="text-sm text-cream/40">Remplis l’objet et le titre pour voir l’aperçu.</p>
        )}
      </Card>

      {/* Envoi */}
      <Card>
        {flash && (
          <p className={`rounded-xl px-3 py-2 text-sm ${flash.ok ? 'bg-gold/10 text-gold' : 'bg-coral/10 text-coral'}`}>{flash.text}</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => action('test')}
            disabled={!complet || !data.services.resend || busy !== ''}
            className="inline-flex items-center gap-2 rounded-full border border-cream/20 px-4 py-2 text-sm font-semibold text-cream/80 hover:text-cream disabled:opacity-40"
          >
            {busy === 'test' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />}
            M’envoyer un test
          </button>
          <button
            onClick={() => action('envoyer')}
            disabled={!complet || !pret || !testeOk || busy !== ''}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-magenta via-coral to-gold px-5 py-2 text-sm font-bold text-night disabled:opacity-40"
          >
            {busy === 'envoyer' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
            Envoyer à {data.abonnes ?? '?'} abonné{data.abonnes === 1 ? '' : 's'}
          </button>
        </div>
        <p className="text-xs text-cream/40">
          Le test part à {data.destinataireTest}. L’envoi général se débloque une fois le test reçu pour cette version exacte du
          texte : toute retouche demande un nouveau test.
        </p>
      </Card>

      {/* Historique */}
      {data.historique.length > 0 && (
        <Card>
          <Label>Derniers envois</Label>
          <ul className="divide-y divide-cream/10 text-sm">
            {data.historique.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-cream/80">{h.name}</span>
                <span className="text-xs text-cream/45">
                  {h.status === 'sent' ? 'Envoyée' : h.status === 'queued' ? 'En cours' : 'Brouillon'} ·{' '}
                  {new Date(h.sent_at ?? h.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function BlocEditeur({ langue, bloc, onChange }: { langue: string; bloc: Bloc; onChange: (p: Partial<Bloc>) => void }) {
  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold uppercase tracking-wider text-gold">{langue}</span>
      <input className={inputCls} placeholder="Titre" value={bloc.title} maxLength={160} onChange={(e) => onChange({ title: e.target.value })} />
      <textarea
        className={`${inputCls} min-h-[160px]`}
        placeholder="Texte"
        value={bloc.body}
        onChange={(e) => onChange({ body: e.target.value })}
      />
      <input className={inputCls} placeholder="Texte du bouton" value={bloc.cta} maxLength={60} onChange={(e) => onChange({ cta: e.target.value })} />
    </div>
  );
}
