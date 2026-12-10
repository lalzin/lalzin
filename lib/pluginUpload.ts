/**
 * Reconnaissance des installateurs déposés dans l'admin.
 *
 * Les fichiers produits par groove-knobs s'appellent
 *   <Nom>-<version>-macOS.pkg  ou  <Nom>-<version>-Windows-Setup.exe
 * et, pour les mises à jour sans installateur de Groove Knobs Connect,
 *   <Nom>-<version>-macOS-bundles.zip
 * où <Nom> est le préfixe du fichier par défaut de chaque élément
 * (FrenchFilter, KickLock, GrooveKnobs pour la suite…). Le nom suffit donc
 * à savoir à quel plugin, quel OS et quelle version appartient un fichier.
 *
 * Fonctions pures : utilisées par la route d'envoi et par l'admin.
 */
import { ALL_PLUGINS, SUITE, type OS, type Plugin } from './plugins';

export const EDITABLES: Plugin[] = SUITE ? [...ALL_PLUGINS, SUITE] : ALL_PLUGINS;

const MOTIF = /^(.+)-(\d+\.\d+\.\d+)-(macOS\.pkg|macOS-bundles\.zip|Windows-Setup\.exe)$/;

/** Préfixe des noms de fichiers d'un élément : « KickLock » pour KickLock-0.1.11-macOS.pkg. */
export function prefixe(p: Plugin): string | null {
  const file = p.downloads.macos?.file ?? p.downloads.windows?.file;
  if (!file) return null;
  const m = file.match(MOTIF);
  return m ? m[1] : null;
}

export type Reconnu = {
  slug: string;
  nom: string;
  os: OS;
  version: string;
  /** installer = .pkg / .exe ; bundles = zip des bundles macOS (Connect). */
  format: 'installer' | 'bundles';
};

/** Plugin, OS et version d'après le nom du fichier ; null si le nom ne suit pas la convention. */
export function reconnaitre(nomFichier: string): Reconnu | null {
  const m = nomFichier.trim().match(MOTIF);
  if (!m) return null;
  const p = EDITABLES.find((e) => prefixe(e) === m[1]);
  if (!p) return null;
  return {
    slug: p.slug,
    nom: p.name,
    os: m[3] === 'Windows-Setup.exe' ? 'windows' : 'macos',
    version: m[2],
    format: m[3] === 'macOS-bundles.zip' ? 'bundles' : 'installer',
  };
}
