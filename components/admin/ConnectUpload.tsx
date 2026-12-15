'use client';

/**
 * Envoi des installateurs de Groove Knobs Connect depuis l'admin, comme
 * « Envoyer une release » des plugins : on dépose
 * GrooveKnobsConnect-x.y.z-macOS.pkg et/ou -Windows-Setup.exe, ils partent
 * du navigateur directement dans R2 (<dossier>/<version>/<fichier>), puis la
 * version et les noms de fichiers présents dans R2 passent dans le brouillon
 * de l'onglet Connect. La mise en ligne reste le bouton « Enregistrer ».
 */
import { useRef, useState } from 'react';
import { Check, CircleAlert, FileUp, Loader2, Upload, X } from 'lucide-react';
import { envoyer, sha256De } from '@/components/admin/ReleaseUpload';
import { formatBytes, type OS } from '@/lib/plugins';

const MOTIF = /^GrooveKnobsConnect-(\d+\.\d+\.\d+)-(macOS\.pkg|Windows-Setup\.exe)$/;

type Statut = 'attente' | 'envoi' | 'ok' | 'erreur';
type Element = { file: File; version: string | null; statut: Statut; envoye: number; erreur?: string };

export default function ConnectUpload({
  dossier,
  onReport,
}: {
  dossier: string;
  /**
   * Version et fichiers réellement présents dans R2 pour cette version ('' = absent),
   * et l'empreinte des installateurs envoyés ici (ligne « connect » du manifeste signé).
   */
  onReport: (version: string, files: Record<OS, string>, sums: Partial<Record<OS, { sha256: string; bytes: number }>>) => void;
}) {
  const [elements, setElements] = useState<Element[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [bilan, setBilan] = useState<{ ok: boolean; texte: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const ajouter = (liste: FileList | null) => {
    if (!liste) return;
    setBilan(null);
    setElements((avant) => {
      const parNom = new Map(avant.map((e) => [e.file.name, e]));
      for (const file of Array.from(liste)) {
        parNom.set(file.name, { file, version: file.name.match(MOTIF)?.[1] ?? null, statut: 'attente', envoye: 0 });
      }
      return [...parNom.values()];
    });
  };
  const maj = (name: string, change: Partial<Element>) =>
    setElements((l) => l.map((e) => (e.file.name === name ? { ...e, ...change } : e)));

  const reconnus = elements.filter((e) => e.version);
  const versions = [...new Set(reconnus.map((e) => e.version as string))];
  const aEnvoyer = reconnus.filter((e) => e.statut !== 'ok');

  const lancer = async () => {
    if (!aEnvoyer.length) return;
    if (versions.length > 1) {
      setBilan({ ok: false, texte: 'Une seule version de Connect à la fois.' });
      return;
    }
    setEnCours(true);
    setBilan(null);
    const sums: Partial<Record<OS, { sha256: string; bytes: number }>> = {};
    try {
      const res = await fetch('/api/admin/connect/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preparer', fichiers: aEnvoyer.map((e) => ({ name: e.file.name, size: e.file.size })) }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        fichiers?: { name: string; ok: boolean; url?: string; raison?: string }[];
      };
      if (!res.ok || !data.fichiers) {
        setBilan({ ok: false, texte: data.error || 'Préparation de l’envoi impossible' });
        return;
      }
      for (const f of data.fichiers) {
        const el = aEnvoyer.find((e) => e.file.name === f.name);
        if (!el) continue;
        if (!f.ok || !f.url) {
          maj(f.name, { statut: 'erreur', erreur: f.raison || 'Refusé' });
          continue;
        }
        maj(f.name, { statut: 'envoi', envoye: 0, erreur: undefined });
        try {
          await envoyer(f.url, el.file, (n) => maj(el.file.name, { envoye: n }));
          sums[el.file.name.endsWith('.pkg') ? 'macos' : 'windows'] = { sha256: await sha256De(el.file), bytes: el.file.size };
          maj(f.name, { statut: 'ok', envoye: el.file.size });
        } catch (err) {
          maj(f.name, { statut: 'erreur', erreur: (err as Error).message });
        }
      }

      const version = versions[0];
      const ver = await fetch('/api/admin/connect/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verifier', version }),
      });
      const v = (await ver.json().catch(() => ({}))) as { fichiers?: Record<OS, { file: string; bytes: number | null }> };
      if (!v.fichiers) {
        setBilan({ ok: false, texte: 'Vérification dans R2 impossible.' });
        return;
      }
      const files: Record<OS, string> = {
        macos: v.fichiers.macos.bytes != null ? v.fichiers.macos.file : '',
        windows: v.fichiers.windows.bytes != null ? v.fichiers.windows.file : '',
      };
      if (!files.macos && !files.windows) {
        setBilan({ ok: false, texte: `Aucun installateur ${version} dans R2 : brouillon inchangé.` });
        return;
      }
      onReport(version, files, sums);
      const os = [files.macos && 'macOS', files.windows && 'Windows'].filter(Boolean).join(' + ');
      setBilan({ ok: true, texte: `Connect passe en ${version} dans le brouillon (${os}). Clique sur Enregistrer pour le servir.` });
    } catch {
      setBilan({ ok: false, texte: 'Envoi interrompu' });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={enCours}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSurvol(false);
          if (!enCours) ajouter(e.dataTransfer.files);
        }}
        className={`flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors disabled:opacity-50 ${
          survol ? 'border-gold bg-gold/10' : 'border-cream/20 hover:border-cream/40'
        }`}
      >
        <FileUp className="h-6 w-6 text-cream/60" aria-hidden />
        <span className="text-sm font-semibold text-cream/85">Glisse l’installateur de Connect ici</span>
        <span className="text-xs text-cream/45">
          GrooveKnobsConnect-0.1.0-macOS.pkg · -Windows-Setup.exe → R2 {dossier}/version/
        </span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept=".pkg,.exe"
        className="hidden"
        onChange={(e) => {
          ajouter(e.target.files);
          e.target.value = '';
        }}
      />

      {elements.length > 0 && (
        <ul className="divide-y divide-cream/[0.08] overflow-hidden rounded-xl border border-cream/10">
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
                    {(e.statut === 'erreur' || !e.version) && <X className="h-4 w-4 text-magenta-soft" aria-label="Erreur" />}
                  </span>
                </div>
                {!e.version && (
                  <p className="mt-0.5 text-[11px] text-magenta-soft">
                    Nom non reconnu : attendu GrooveKnobsConnect-0.1.0-macOS.pkg ou GrooveKnobsConnect-0.1.0-Windows-Setup.exe. Ignoré.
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
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1 text-xs text-cream/50">
            {versions.length > 1 ? 'Plusieurs versions déposées : garde-en une seule.' : `Version ${versions[0]}`}
          </span>
          <button
            type="button"
            onClick={lancer}
            disabled={enCours || !aEnvoyer.length || versions.length > 1}
            className="inline-flex items-center gap-2 rounded-full border border-gold/50 px-4 py-2 text-sm font-semibold text-gold transition-colors hover:bg-gold/10 disabled:border-cream/10 disabled:text-cream/30 disabled:hover:bg-transparent"
          >
            {enCours ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
            Envoyer
          </button>
        </div>
      )}

      {bilan && (
        <p className={`flex items-start gap-2 text-xs ${bilan.ok ? 'text-teal-soft' : 'text-magenta-soft'}`}>
          {bilan.ok ? <Check className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> : <CircleAlert className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden />}
          {bilan.texte}
        </p>
      )}
    </div>
  );
}
