'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card } from '@/components/admin/fields';
import ConnectUpload from '@/components/admin/ConnectUpload';
import { Plus, RefreshCw, Save, Trash2 } from 'lucide-react';

type Periodes = { total: number; d7: number; d30: number };
type Stats = {
  updates: Periodes;
  installs: Periodes;
  uninstalls: Periodes;
  byPlugin: {
    slug: string;
    updates: Periodes;
    installs: Periodes;
    uninstalls: number;
    versions: { version: string; count: number }[];
  }[];
  downloads: { install: Periodes; update: Periodes; app: Periodes };
  emails: { total: number; d30: number; newsletter: number };
  error: string | null;
};
type Entry = { version: string; date: string; notes: { fr: string[]; en: string[] } };
type Settings = {
  version: string;
  folder: string;
  files: { macos: string; windows: string };
  /** Empreinte de l'installateur par OS, pour une version (ligne « connect » du manifeste). */
  sums?: Partial<Record<'macos' | 'windows', { version: string; sha256: string; bytes: number }>>;
  changelog: Record<string, Entry[]>;
};
type Data = {
  stats: Stats | null;
  settings: Settings;
  keys: { macos: string | null; windows: string | null };
  plugins: { slug: string; name: string; version: string }[];
  blocked: { token_hash: string; note: string | null; created_at: string }[];
  limits: { pluginDay: number; hour: number };
  services: { secret: boolean; resend: boolean; r2: boolean; supabase: boolean };
};

const CARTE = 'rounded-2xl border border-cream/12 bg-cream/[0.04]';
const TITRE = 'text-xs font-semibold uppercase tracking-wider text-gold';
const inputCls =
  'w-full rounded-xl border border-cream/15 bg-night-deep/60 px-3 py-2 text-sm text-cream placeholder:text-cream/25 focus:border-gold focus:outline-none';

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-cream/45">{children}</span>;
}

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const propres = (notes: string[]) => notes.map((l) => l.trim()).filter(Boolean);

/** Retire les lignes vides des notes avant l'envoi. */
const nettoyer = (s: Settings): Settings => ({
  ...s,
  changelog: Object.fromEntries(
    Object.entries(s.changelog).map(([slug, list]) => [
      slug,
      list.map((e) => ({ ...e, notes: { fr: propres(e.notes.fr), en: propres(e.notes.en) } })),
    ]),
  ),
});

/** Onglet « Connect » : statistiques de l'app de bureau + réglages et notes de version. */
export default function ConnectPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [saving, setSaving] = useState(false);
  const [slug, setSlug] = useState('');
  const [blockValue, setBlockValue] = useState('');
  const [blockNote, setBlockNote] = useState('');
  const [blockMsg, setBlockMsg] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await fetch('/api/admin/connect');
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return setError(j.error || 'Lecture impossible');
      setData(j);
      setDraft(j.settings);
      setSlug((s) => s || j.plugins[0]?.slug || '');
    } catch {
      setError('Lecture impossible');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Card><p className="text-sm text-coral">{error}</p></Card>;
  if (!data || !draft) return <Card><p className="text-sm text-cream/50">Chargement…</p></Card>;

  const s = data.stats;
  const nomDe = (sl: string) => (sl === 'connect' ? 'Connect' : data.plugins.find((p) => p.slug === sl)?.name ?? sl);
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.settings);
  const set = (p: Partial<Settings>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const entries = draft.changelog[slug] ?? [];
  const setEntries = (list: Entry[]) => set({ changelog: { ...draft.changelog, [slug]: list } });
  const setEntry = (i: number, p: Partial<Entry>) => setEntries(entries.map((e, j) => (j === i ? { ...e, ...p } : e)));

  const save = async () => {
    setSaving(true);
    setFlash('');
    try {
      const res = await fetch('/api/admin/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nettoyer(draft)),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok) {
        setFlash(['Enregistré', ...((j.bilan as string[] | undefined) ?? [])].join(' · '));
        await load();
      } else setFlash(j.error || 'Échec');
    } catch {
      setFlash('Erreur réseau');
    } finally {
      setSaving(false);
    }
  };

  const bloquer = async (value: string, blocked: boolean, note = '') => {
    setBlockMsg('');
    try {
      const res = await fetch('/api/admin/connect/block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value, blocked, note: note || undefined }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return setBlockMsg(j.error || 'Échec');
      setBlockMsg(blocked ? `Bloqué (${j.hash})` : 'Débloqué');
      setBlockValue('');
      setBlockNote('');
      await load();
    } catch {
      setBlockMsg('Erreur réseau');
    }
  };

  const manquants = [
    !data.services.secret && 'CONNECT_TOKEN_SECRET',
    !data.services.resend && 'RESEND_API_KEY',
    !data.services.r2 && 'R2_*',
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      {manquants.length > 0 && (
        <Card>
          <p className="text-sm text-coral">
            Vérification des adresses ou téléchargements via Connect impossibles tant que ces variables manquent sur
            Vercel : {manquants.join(', ')}.
          </p>
        </Card>
      )}
      {s?.error && (
        <Card>
          <p className="text-sm text-coral">
            Lecture des statistiques incomplète ({s.error}). Exécute <code>supabase/connect.sql</code> dans Supabase &gt; SQL Editor.
          </p>
        </Card>
      )}

      {s && (
        <>
          {/* Totaux */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
            {[
              { label: 'Mises à jour installées', value: s.updates.total, sub: `${s.updates.d7} en 7 j · ${s.updates.d30} en 30 j` },
              { label: 'Installations', value: s.installs.total, sub: `${s.installs.d7} en 7 j · ${s.installs.d30} en 30 j` },
              { label: 'Désinstallations', value: s.uninstalls.total, sub: `${s.uninstalls.d7} en 7 j · ${s.uninstalls.d30} en 30 j` },
              { label: 'App Connect téléchargée', value: s.downloads.app.total, sub: `${s.downloads.app.d7} en 7 j · ${s.downloads.app.d30} en 30 j` },
              { label: 'Adresses vérifiées', value: s.emails.total, sub: `${s.emails.d30} en 30 j · ${s.emails.newsletter} newsletter` },
            ].map((k) => (
              <div key={k.label} className={`${CARTE} p-3 sm:p-5`}>
                <p className="font-display text-2xl font-bold tabular-nums text-gold sm:text-3xl">{k.value}</p>
                <p className="mt-0.5 truncate text-[10px] uppercase tracking-wider text-cream/50 sm:text-xs">{k.label}</p>
                <p className="mt-1 text-[11px] text-cream/40">{k.sub}</p>
              </div>
            ))}
          </div>

          {/* Téléchargements */}
          <div className={`${CARTE} p-5`}>
            <p className={`${TITRE} mb-3`}>Téléchargements de plugins via Connect</p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-cream/40">
                  <th className="py-1 font-semibold">Type</th>
                  <th className="py-1 text-right font-semibold">Total</th>
                  <th className="py-1 text-right font-semibold">7 j</th>
                  <th className="py-1 text-right font-semibold">30 j</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream/[0.07] tabular-nums">
                {[
                  { label: 'Installations', p: s.downloads.install },
                  { label: 'Mises à jour', p: s.downloads.update },
                ].map((r) => (
                  <tr key={r.label} className="text-cream/80">
                    <td className="py-2 pr-3">{r.label}</td>
                    <td className="py-2 text-right font-semibold text-cream">{r.p.total}</td>
                    <td className="py-2 text-right">{r.p.d7}</td>
                    <td className="py-2 text-right">{r.p.d30}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-cream/40">
              Fichiers servis par l’app (adresse vérifiée requise). Les totaux du haut comptent ce que l’app a
              réellement installé. Événements anonymes, compteurs agrégés par jour. Limites par jeton :{' '}
              {data.limits.pluginDay} par plugin et par jour, {data.limits.hour} par heure.
            </p>
          </div>

          {/* Par plugin */}
          <div className={`${CARTE} p-5`}>
            <p className={`${TITRE} mb-3`}>Par plugin (installé par Connect)</p>
            {s.byPlugin.length === 0 ? (
              <p className="text-sm text-cream/45">Aucune donnée</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-cream/40">
                    <th className="py-1 font-semibold">Plugin</th>
                    <th className="py-1 text-right font-semibold">Mises à jour</th>
                    <th className="py-1 text-right font-semibold">7 j</th>
                    <th className="py-1 text-right font-semibold">30 j</th>
                    <th className="py-1 text-right font-semibold">Installations</th>
                    <th className="py-1 text-right font-semibold">Désinst.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream/[0.07] tabular-nums">
                  {s.byPlugin.map((p) => (
                    <tr key={p.slug} className="align-top text-cream/80">
                      <td className="py-2 pr-3">
                        <span className="text-cream">{nomDe(p.slug)}</span>
                        {p.versions.length > 0 && (
                          <span className="mt-1 flex flex-wrap gap-1">
                            {p.versions.map((v) => (
                              <span key={v.version} className="rounded-full bg-cream/[0.07] px-2 py-0.5 text-[11px] text-cream/60">
                                → {v.version} : {v.count}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-right font-semibold text-cream">{p.updates.total}</td>
                      <td className="py-2 text-right">{p.updates.d7}</td>
                      <td className="py-2 text-right">{p.updates.d30}</td>
                      <td className="py-2 text-right">{p.installs.total}</td>
                      <td className="py-2 text-right">{p.uninstalls}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <button onClick={load} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gold hover:underline">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              Actualiser
            </button>
          </div>
        </>
      )}

      {/* Blocage */}
      <Card>
        <p className={TITRE}>Bloquer un jeton</p>
        <p className="text-xs text-cream/45">
          Adresse email ou empreinte de jeton (22 caractères). Un jeton bloqué ne télécharge plus rien via Connect ;
          bloquer une adresse bloque tous ses jetons. Seule l’empreinte est enregistrée.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            className={`${inputCls} flex-[2]`}
            value={blockValue}
            onChange={(e) => setBlockValue(e.target.value)}
            placeholder="adresse@exemple.com ou empreinte"
          />
          <input
            className={`${inputCls} flex-1`}
            value={blockNote}
            onChange={(e) => setBlockNote(e.target.value)}
            placeholder="Note (sans l’adresse)"
          />
          <button
            type="button"
            disabled={!blockValue.trim()}
            onClick={() => bloquer(blockValue.trim(), true, blockNote.trim())}
            className="rounded-full border border-coral/50 px-4 py-2 text-sm font-semibold text-coral hover:bg-coral/10 disabled:opacity-40"
          >
            Bloquer
          </button>
        </div>
        {blockMsg && <p className="text-xs text-gold">{blockMsg}</p>}
        {data.blocked.length > 0 && (
          <ul className="divide-y divide-cream/[0.07] text-sm">
            {data.blocked.map((b) => (
              <li key={b.token_hash} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate font-mono text-xs text-cream/80">
                  {b.token_hash}
                  {b.note && <span className="ml-2 font-sans text-cream/45">{b.note}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => bloquer(b.token_hash, false)}
                  className="flex-none text-xs font-semibold text-gold hover:underline"
                >
                  Débloquer
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Réglages de l'app */}
      <Card>
        <p className={TITRE}>App Connect</p>
        <ConnectUpload
          dossier={draft.folder || 'groove-knobs-connect'}
          onReport={(version, files, sums) => {
            // empreintes : celles des fichiers envoyés ; les autres restent si elles sont de cette version
            const garde = Object.fromEntries(
              Object.entries(draft.sums ?? {}).filter(([os, s]) => s?.version === version && files[os as 'macos' | 'windows']),
            );
            const neuves = Object.fromEntries(Object.entries(sums).map(([os, s]) => [os, { version, ...s! }]));
            set({ version, files, sums: { ...garde, ...neuves } });
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <Label>Version publiée</Label>
            <input className={inputCls} value={draft.version} onChange={(e) => set({ version: e.target.value })} placeholder="0.1.0" />
          </label>
          <label className="block">
            <Label>Dossier R2</Label>
            <input className={inputCls} value={draft.folder} onChange={(e) => set({ folder: e.target.value })} placeholder="groove-knobs-connect" />
          </label>
          {(['macos', 'windows'] as const).map((os) => (
            <label key={os} className="block">
              <Label>Fichier {os === 'macos' ? 'macOS' : 'Windows'}</Label>
              <input
                className={inputCls}
                value={draft.files[os]}
                onChange={(e) => set({ files: { ...draft.files, [os]: e.target.value } })}
                placeholder={os === 'macos' ? 'GrooveKnobsConnect-0.1.0-macOS.pkg' : 'GrooveKnobsConnect-0.1.0-Windows-Setup.exe'}
              />
              <span className="mt-1 block truncate text-[11px] text-cream/40">
                {data.keys[os] ? `R2 : ${data.keys[os]}` : 'Bientôt disponible (aucun fichier réglé)'}
              </span>
              <span className="block truncate text-[11px] text-cream/40">
                {draft.sums?.[os]?.version === draft.version
                  ? `Mise à jour automatique : empreinte ${draft.sums[os]!.sha256.slice(0, 12)}…`
                  : 'Mise à jour automatique : pas d’empreinte (envoie l’installateur ci-dessus)'}
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-cream/40">
          Clé R2 = dossier/version/fichier. Fichier vide : repli sur CONNECT_R2_KEY_MACOS / CONNECT_R2_KEY_WINDOWS (clé complète), sinon « bientôt disponible ».
        </p>
      </Card>

      {/* Notes de version */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={TITRE}>Notes de version (affichées dans Connect)</p>
          <select
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="rounded-xl border border-cream/15 bg-night-deep/60 px-3 py-2 text-sm text-cream"
          >
            {data.plugins.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name} ({(draft.changelog[p.slug] ?? []).length})
              </option>
            ))}
          </select>
        </div>

        {entries.length === 0 && <p className="text-sm text-cream/45">Aucune note pour ce plugin.</p>}
        {entries.map((e, i) => (
          <div key={i} className="space-y-2 rounded-xl border border-cream/10 p-3">
            <div className="flex items-end gap-2">
              <label className="block flex-1">
                <Label>Version</Label>
                <input className={inputCls} value={e.version} onChange={(ev) => setEntry(i, { version: ev.target.value })} />
              </label>
              <label className="block flex-1">
                <Label>Date</Label>
                <input type="date" className={inputCls} value={e.date} onChange={(ev) => setEntry(i, { date: ev.target.value })} />
              </label>
              <button
                type="button"
                onClick={() => setEntries(entries.filter((_, j) => j !== i))}
                className="mb-1 grid h-9 w-9 flex-none place-items-center rounded-full text-cream/45 hover:bg-cream/10 hover:text-coral"
                aria-label="Supprimer cette version"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {(['fr', 'en'] as const).map((l) => (
                <label key={l} className="block">
                  <Label>Notes {l.toUpperCase()} (une par ligne)</Label>
                  <textarea
                    rows={3}
                    className={inputCls}
                    value={e.notes[l].join('\n')}
                    onChange={(ev) => setEntry(i, { notes: { ...e.notes, [l]: ev.target.value.split('\n') } })}
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setEntries([
              { version: data.plugins.find((p) => p.slug === slug)?.version ?? '', date: aujourdhui(), notes: { fr: [], en: [] } },
              ...entries,
            ])
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-cream/15 px-3 py-1.5 text-xs text-cream/80 hover:text-cream"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Ajouter une version
        </button>
      </Card>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={!dirty || saving}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-all ${
            dirty
              ? 'bg-gradient-to-r from-magenta via-coral to-gold text-night shadow-lg shadow-magenta/30 hover:scale-105'
              : 'cursor-default border border-cream/15 text-cream/40'
          }`}
        >
          <Save className="h-4 w-4" aria-hidden />
          {saving ? 'Enregistrement…' : dirty ? 'Enregistrer' : 'Enregistré'}
        </button>
        {flash && <span className="text-sm text-gold">{flash}</span>}
      </div>
    </div>
  );
}
