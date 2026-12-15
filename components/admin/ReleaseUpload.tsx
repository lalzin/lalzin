'use client';

/**
 * Envoi d'une release depuis l'admin : on dépose tous les installateurs
 * (.pkg macOS et .exe Windows, plus le zip des bundles macOS de Connect)
 * d'un coup, chacun est reconnu à son nom et rangé dans R2 à sa place,
 * <dossier>/<version>/<fichier>. Le navigateur calcule aussi le SHA-256 de
 * chaque fichier envoyé, reporté dans le brouillon (manifeste signé de Connect).
 *
 * Les fichiers partent du navigateur directement vers R2 (URL présignée) :
 * Vercel n'accepte pas des requêtes de 250 Mo. Une fois tout envoyé, ce qui
 * est complet (macOS et Windows présents pour la version) est reporté dans
 * le brouillon du catalogue ; la mise en ligne reste le bouton Publier.
 */
import { useMemo, useRef, useState } from 'react';
import { Check, CircleAlert, FileUp, Loader2, Trash2, Upload, X } from 'lucide-react';
import type { PluginConfig } from '@/lib/pluginConfig';
import { merge } from '@/lib/pluginMerge';
import { EDITABLES, reconnaitre, type Reconnu } from '@/lib/pluginUpload';
import { OS_LABEL, formatBytes, r2Folder, type OS } from '@/lib/plugins';

export type FichiersR2 = Record<OS, { file: string; bytes: number | null }> & {
  /** Zip des bundles macOS (Connect), absent de R2 si bytes = null. */
  bundles?: { file: string; bytes: number | null };
};

/** SHA-256 hexadécimal d'un fichier, calculé dans le navigateur. */
export async function sha256De(file: File): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
}

type Statut = 'attente' | 'envoi' | 'ok' | 'erreur';
type Element = { file: File; info: Reconnu | null; statut: Statut; envoye: number; erreur?: string };
type Bilan = { ok: boolean; texte: string };

const PARALLELE = 2;
const ordre = (slug: string) => EDITABLES.findIndex((p) => p.slug === slug);

/** PUT direct vers R2 avec progression. */
export function envoyer(url: string, file: File, onProgress: (n: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else if (xhr.status === 403) reject(new Error('Refusé par R2 : le jeton a-t-il le droit d’écriture ?'));
      else reject(new Error(`Erreur R2 ${xhr.status}`));
    };
    // Statut 0 : la requête n'a pas pu partir, presque toujours la règle CORS du bucket.
    xhr.onerror = () => reject(new Error('Bloqué par le navigateur alors que le serveur peut écrire dans R2 : règle CORS du bucket ou connexion coupée.'));
    xhr.send(file);
  });
}

export default function ReleaseUpload({
  config,
  r2Actif,
  onReport,
}: {
  config: PluginConfig;
  r2Actif: boolean;
  onReport: (slug: string, version: string, fichiers: FichiersR2, empreintes: Record<string, string>) => void;
}) {
  const [elements, setElements] = useState<Element[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [bilans, setBilans] = useState<Bilan[]>([]);
  const input = useRef<HTMLInputElement>(null);

  const ajouter = (liste: FileList | null) => {
    if (!liste) return;
    setBilans([]);
    setElements((avant) => {
      const parNom = new Map(avant.map((e) => [e.file.name, e]));
      for (const file of Array.from(liste)) {
        parNom.set(file.name, { file, info: reconnaitre(file.name), statut: 'attente', envoye: 0 });
      }
      // Trié comme le catalogue, puis macOS avant Windows ; les inconnus à la fin.
      return [...parNom.values()].sort((a, b) => {
        if (!a.info || !b.info) return a.info ? -1 : b.info ? 1 : a.file.name.localeCompare(b.file.name);
        return ordre(a.info.slug) - ordre(b.info.slug) || a.info.os.localeCompare(b.info.os);
      });
    });
  };

  const maj = (name: string, change: Partial<Element>) =>
    setElements((l) => l.map((e) => (e.file.name === name ? { ...e, ...change } : e)));

  const dossierDe = (slug: string) => {
    const p = EDITABLES.find((e) => e.slug === slug);
    return p ? r2Folder(merge(p, config.bySlug[slug])) : slug;
  };

  const reconnus = elements.filter((e) => e.info);
  const aEnvoyer = reconnus.filter((e) => e.statut !== 'ok');
  const total = reconnus.reduce((s, e) => s + e.file.size, 0);
  const envoye = reconnus.reduce((s, e) => s + (e.statut === 'ok' ? e.file.size : e.envoye), 0);

  // Versions détectées, pour le résumé (« Kick Lock 0.1.12 · macOS + Windows »).
  const resume = useMemo(() => {
    const m = new Map<string, { nom: string; version: string; os: Set<OS> }>();
    for (const e of elements.filter((x) => x.info)) {
      const k = `${e.info!.slug}@${e.info!.version}`;
      if (!m.has(k)) m.set(k, { nom: e.info!.nom, version: e.info!.version, os: new Set() });
      // le zip de Connect ne compte pas : macOS + Windows = les deux installateurs
      if (e.info!.format === 'installer') m.get(k)!.os.add(e.info!.os);
    }
    return [...m.values()];
  }, [elements]);

  const lancer = async () => {
    if (!aEnvoyer.length) return;
    setEnCours(true);
    setBilans([]);
    try {
      const res = await fetch('/api/admin/plugins/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'preparer',
          fichiers: aEnvoyer.map((e) => ({ name: e.file.name, size: e.file.size })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        fichiers?: { name: string; ok: boolean; url?: string; raison?: string }[];
      };
      if (!res.ok || !data.fichiers) {
        setBilans([{ ok: false, texte: data.error || 'Préparation de l’envoi impossible' }]);
        return;
      }

      // File d'attente, PARALLELE envois à la fois.
      const file = [...data.fichiers];
      const empreintes: Record<string, string> = {};
      const travailleur = async () => {
        for (let f = file.shift(); f; f = file.shift()) {
          const el = aEnvoyer.find((e) => e.file.name === f!.name);
          if (!el) continue;
          if (!f.ok || !f.url) {
            maj(f.name, { statut: 'erreur', erreur: f.raison || 'Refusé' });
            continue;
          }
          maj(f.name, { statut: 'envoi', envoye: 0, erreur: undefined });
          try {
            await envoyer(f.url, el.file, (n) => maj(el.file.name, { envoye: n }));
            empreintes[el.file.name] = await sha256De(el.file);
            maj(f.name, { statut: 'ok', envoye: el.file.size });
          } catch (err) {
            maj(f.name, { statut: 'erreur', erreur: (err as Error).message });
          }
        }
      };
      await Promise.all(Array.from({ length: PARALLELE }, travailleur));

      // Ce qui est désormais dans R2, version par version.
      const cibles = [...new Map(reconnus.map((e) => [`${e.info!.slug}@${e.info!.version}`, e.info!])).values()].map(
        (i) => ({ slug: i.slug, version: i.version }),
      );
      const ver = await fetch('/api/admin/plugins/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verifier', cibles }),
      });
      const v = (await ver.json().catch(() => ({}))) as {
        resultats?: { slug: string; version: string; fichiers: FichiersR2 | null }[];
      };
      const nouveaux: Bilan[] = [];
      for (const r of v.resultats ?? []) {
        const nom = EDITABLES.find((p) => p.slug === r.slug)?.name ?? r.slug;
        const manque = r.fichiers ? (['macos', 'windows'] as OS[]).filter((os) => r.fichiers![os].bytes == null) : [];
        if (!r.fichiers || manque.length) {
          nouveaux.push({
            ok: false,
            texte: `${nom} ${r.version} : ${manque.map((os) => OS_LABEL[os]).join(' et ') || 'fichiers'} absent de R2, version inchangée.`,
          });
        } else {
          onReport(r.slug, r.version, r.fichiers, empreintes);
          nouveaux.push({ ok: true, texte: `${nom} passe en ${r.version} dans le brouillon.` });
        }
      }
      setBilans(nouveaux);
    } catch {
      setBilans([{ ok: false, texte: 'Envoi interrompu' }]);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="rounded-2xl border border-cream/12 bg-cream/[0.04] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold">Envoyer une release</p>
          <p className="mt-1 text-xs text-cream/50">
            Dépose tous les .pkg, .exe et -macOS-bundles.zip : chacun est reconnu à son nom et rangé dans R2 à sa place ; leur SHA-256 passe dans le brouillon.
          </p>
        </div>
        {elements.length > 0 && !enCours && (
          <button
            type="button"
            onClick={() => {
              setElements([]);
              setBilans([]);
            }}
            aria-label="Vider la liste"
            className="rounded-full p-2 text-cream/45 hover:bg-cream/10 hover:text-cream"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {!r2Actif && (
        <p className="mt-3 flex items-start gap-2 text-xs text-magenta-soft">
          <CircleAlert className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
          R2 n’est pas configuré sur le serveur : l’envoi est impossible.
        </p>
      )}

      {/* Zone de dépôt */}
      <button
        type="button"
        disabled={enCours || !r2Actif}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSurvol(false);
          if (!enCours && r2Actif) ajouter(e.dataTransfer.files);
        }}
        className={`mt-3 flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition-colors disabled:opacity-50 ${
          survol ? 'border-gold bg-gold/10' : 'border-cream/20 hover:border-cream/40'
        }`}
      >
        <FileUp className="h-6 w-6 text-cream/60" aria-hidden />
        <span className="text-sm font-semibold text-cream/85">Glisse les fichiers ici</span>
        <span className="text-xs text-cream/45">ou touche pour choisir · KickLock-0.1.12-macOS.pkg…</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept=".pkg,.exe,.zip"
        className="hidden"
        onChange={(e) => {
          ajouter(e.target.files);
          e.target.value = '';
        }}
      />

      {resume.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {resume.map((r) => (
            <li
              key={`${r.nom}${r.version}`}
              className={`rounded-full border px-2.5 py-1 text-xs ${
                r.os.size === 2 ? 'border-cream/12 text-cream/65' : 'border-gold/40 text-gold'
              }`}
            >
              {r.nom} {r.version} · {r.os.size === 2 ? 'macOS + Windows' : `${OS_LABEL[[...r.os][0]]} seul`}
            </li>
          ))}
        </ul>
      )}

      {elements.length > 0 && (
        <ul className="mt-3 divide-y divide-cream/[0.08] overflow-hidden rounded-xl border border-cream/10">
          {elements.map((e) => {
            const pct = e.file.size ? Math.round((e.envoye / e.file.size) * 100) : 0;
            return (
              <li key={e.file.name} className="px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-cream/85">{e.file.name}</span>
                  <span className="flex-none text-[11px] text-cream/40">{formatBytes(e.file.size, 'fr')}</span>
                  <span className="flex h-5 w-5 flex-none items-center justify-center">
                    {e.statut === 'envoi' && <Loader2 className="h-4 w-4 animate-spin text-gold" aria-label="Envoi" />}
                    {e.statut === 'ok' && <Check className="h-4 w-4 text-teal-soft" aria-label="Envoyé" />}
                    {(e.statut === 'erreur' || !e.info) && <X className="h-4 w-4 text-magenta-soft" aria-label="Erreur" />}
                  </span>
                </div>
                {e.info ? (
                  <p className="mt-0.5 truncate text-[11px] text-cream/45">
                    {e.info.nom} · {OS_LABEL[e.info.os]}
                    {e.info.format === 'bundles' ? ' (zip Connect)' : ''} ·{' '}
                    <span className="font-mono">
                      {dossierDe(e.info.slug)}/{e.info.version}/
                    </span>
                  </p>
                ) : e.file.name.startsWith('GrooveKnobsConnect-') ? (
                  <p className="mt-0.5 text-[11px] text-magenta-soft">
                    Installateur de l’app Connect : à déposer dans l’onglet Connect. Ignoré ici.
                  </p>
                ) : (
                  <p className="mt-0.5 text-[11px] text-magenta-soft">
                    Nom non reconnu : attendu Nom-0.1.12-macOS.pkg, Nom-0.1.12-macOS-bundles.zip ou Nom-0.1.12-Windows-Setup.exe. Ignoré.
                  </p>
                )}
                {e.erreur && <p className="mt-0.5 text-[11px] text-magenta-soft">{e.erreur}</p>}
                {e.statut === 'envoi' && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-cream/10">
                    <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {reconnus.length > 0 && (
        <div className="mt-3 flex items-center gap-3">
          <span className="min-w-0 flex-1 text-xs text-cream/50">
            {enCours
              ? `${formatBytes(envoye, 'fr')} sur ${formatBytes(total, 'fr')}`
              : `${aEnvoyer.length} fichier${aEnvoyer.length > 1 ? 's' : ''} à envoyer · ${formatBytes(total, 'fr')}`}
          </span>
          <button
            type="button"
            onClick={lancer}
            disabled={enCours || !aEnvoyer.length || !r2Actif}
            className="inline-flex items-center gap-2 rounded-full border border-gold/50 px-4 py-2 text-sm font-semibold text-gold transition-colors hover:bg-gold/10 disabled:border-cream/10 disabled:text-cream/30 disabled:hover:bg-transparent"
          >
            {enCours ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
            Envoyer
          </button>
        </div>
      )}

      {bilans.length > 0 && (
        <ul className="mt-3 space-y-1">
          {bilans.map((b) => (
            <li key={b.texte} className={`flex items-start gap-2 text-xs ${b.ok ? 'text-teal-soft' : 'text-magenta-soft'}`}>
              {b.ok ? <Check className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> : <CircleAlert className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden />}
              {b.texte}
            </li>
          ))}
          {bilans.some((b) => b.ok) && (
            <li className="pt-1 text-xs text-cream/60">Vérifie puis clique sur Publier pour mettre en ligne.</li>
          )}
        </ul>
      )}
    </div>
  );
}
