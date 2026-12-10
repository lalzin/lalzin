/**
 * Application des surcharges de l'admin sur les valeurs par défaut d'un
 * plugin. Fonctions pures, utilisables côté serveur comme dans l'admin
 * (qui affiche ainsi le chemin R2 exact que le site va demander).
 */
import type { BundlesZip, OS, Plugin, PluginDownload } from './plugins';

export type DownloadOverride = Partial<Pick<PluginDownload, 'file' | 'bytes' | 'requirements' | 'formats' | 'sha256'>> & {
  /** macOS : zip des bundles pour Connect (nom, SHA-256, taille). */
  bundles?: BundlesZip;
};

export type PluginOverride = {
  version?: string;
  /** Dossier R2 ; vide = le dossier par défaut (le slug, groove-knobs pour la suite). */
  folder?: string;
  downloads?: Partial<Record<OS, DownloadOverride>>;
};

const OSES: OS[] = ['macos', 'windows'];

/**
 * Applique les surcharges d'un plugin sur ses valeurs par défaut.
 *
 * Quand seule la version change, le nom de fichier suit : les installateurs
 * s'appellent `<Nom>-<version>-<OS>…`, donc `FrenchFilter-0.1.9-macOS.pkg`
 * devient `FrenchFilter-0.2.0-macOS.pkg`. La taille par défaut, qui était
 * celle de l'ancienne version, est alors masquée. Un nom de fichier ou une
 * taille saisis dans l'admin restent prioritaires. Les empreintes SHA-256
 * de l'ancienne version ne valent plus : elles sont retirées, comme la taille
 * du zip des bundles (dont le nom suit aussi la version).
 */
export function merge(base: Plugin, override?: PluginOverride): Plugin {
  if (!override) return base;
  const version = override.version?.trim() || base.version;
  const autreVersion = version !== base.version;

  const downloads = { ...base.downloads };
  for (const os of OSES) {
    const d = downloads[os];
    if (!d) continue;
    const suivi: PluginDownload = autreVersion
      ? {
          ...d,
          file: d.file ? d.file.split(base.version).join(version) : d.file,
          bytes: null,
          sha256: undefined,
          bundles: d.bundles?.file ? { file: d.bundles.file.split(base.version).join(version) } : undefined,
        }
      : d;
    const patch = stripEmpty(override.downloads?.[os]);
    const bundles = { ...suivi.bundles, ...patch.bundles };
    downloads[os] = {
      ...suivi,
      ...patch,
      bundles: bundles.file || bundles.sha256 || bundles.bytes != null ? bundles : undefined,
    };
  }

  return {
    ...base,
    version,
    r2Folder: override.folder?.trim() || base.r2Folder,
    downloads,
  };
}

/** Ignore les champs laissés vides dans l'admin. */
function stripEmpty(patch?: DownloadOverride): DownloadOverride {
  if (!patch) return {};
  const out: DownloadOverride = {};
  if (patch.file) out.file = patch.file;
  if (patch.bytes != null) out.bytes = patch.bytes;
  if (patch.requirements) out.requirements = patch.requirements;
  if (patch.formats?.length) out.formats = patch.formats;
  if (patch.sha256) out.sha256 = patch.sha256.trim().toLowerCase();
  if (patch.bundles) {
    const b: BundlesZip = {};
    if (patch.bundles.file) b.file = patch.bundles.file;
    if (patch.bundles.sha256) b.sha256 = patch.bundles.sha256.trim().toLowerCase();
    if (patch.bundles.bytes != null) b.bytes = patch.bundles.bytes;
    if (b.file || b.sha256 || b.bytes != null) out.bundles = b;
  }
  return out;
}
