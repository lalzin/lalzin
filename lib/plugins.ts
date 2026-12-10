/**
 * ════════════════════════════════════════════════════════════════════
 *  GROOVE KNOBS — données des plugins
 * ════════════════════════════════════════════════════════════════════
 *  Source unique : lib/plugins.json (généré avec les visuels par le
 *  projet groove-knobs). Aucun texte de plugin n'est écrit en dur dans
 *  les pages : tout passe par ce module.
 *
 *  Un plugin n'apparaît sur le site que si son slug est dans
 *  PUBLISHED_SLUGS — pour en publier un nouveau, il suffit de l'ajouter.
 * ════════════════════════════════════════════════════════════════════
 */
import data from './plugins.json';
import states from './pluginStates.json';
import type { L } from './content';

/* --------------------------------------------------------------- TYPES */
export type OS = 'macos' | 'windows';

export type PluginColors = {
  background: string;
  accent: string;
  accent2: string;
  cream: string;
  accent3?: string;
};

export type PluginDownload = {
  file: string;
  /** `null` = build pas encore disponible pour cet OS. */
  bytes: number | null;
  requirements: string;
  formats: string[];
  /** Mention de signature, ex. « Developer ID + notarised by Apple ». */
  signed?: string;
  /** Lien public de la release (information ; le téléchargement passe par R2). */
  url?: string;
  /** Plugins contenus dans l'installateur, quand il y en a plusieurs. */
  includes?: string[];
  /**
   * SHA-256 (hex minuscule) de l'installateur publié, écrit par les scripts
   * de build à côté du fichier (<fichier>.sha256). Signé dans le manifeste
   * de Groove Knobs Connect, qui le vérifie avant de lancer l'installateur
   * (obligatoire sous Windows, faute de signature Authenticode).
   */
  sha256?: string;
  /**
   * macOS seulement : zip des bundles VST3 + AU signés et notarisés
   * (<Nom>-<version>-macOS-bundles.zip), pour les mises à jour sans
   * installateur de Connect. Proposé à l'app dès que `sha256` est renseigné.
   */
  bundles?: BundlesZip;
};

export type BundlesZip = {
  /** Absent = déduit du .pkg : « -macOS.pkg » → « -macOS-bundles.zip ». */
  file?: string;
  sha256?: string;
  bytes?: number | null;
};

/** Un plugin est un effet audio, sauf s'il est déclaré instrument. */
export type PluginType = 'instrument' | 'effect';

export type Plugin = {
  slug: string;
  name: string;
  version: string;
  /** Dossier R2 (réglable dans /admin). Absent = le slug. */
  r2Folder?: string;
  mascot: string;
  /** Absent = effet (compatibilité avec les premiers plugins). */
  type?: PluginType;
  /** Latence annoncée en millisecondes, quand elle est significative. */
  latency_ms?: number;
  colors: PluginColors;
  tagline: L;
  description: L;
  features: { fr: string[]; en: string[] };
  presets: string[];
  downloads: Record<OS, PluginDownload>;
  /** Galerie choisie par le projet groove-knobs : fichier + légende FR / EN. */
  gallery?: { file: string; caption: L }[];
  /** Précision sur la latence (modes), affichée à la place de `latency_ms`. */
  latency_note?: L;
};

export type Suite = {
  name: string;
  by: string;
  signature: string;
  tagline: L;
  images: { og: string; banner: string };
  /** Installateur de toute la suite (absent tant qu'il n'existe pas). */
  version?: string;
  downloads?: Record<OS, PluginDownload>;
  /** Noms des plugins contenus dans l'installateur de la suite. */
  includes?: string[];
};

/* ---------------------------------------------------------- PUBLICATION */
/**
 * Plugins publiés par défaut. La liste réellement en ligne est éditable
 * depuis /admin : voir lib/pluginConfig.ts, qui fait autorité côté serveur.
 * En ajoutant un slug, génère aussi son visuel d'email :
 *   sips -s format jpeg -s formatOptions 82 \
 *     ../groove-knobs/web-assets/<slug>/og.png \
 *     --out public/images/plugins/<slug>/og-email.jpg
 */
export const DEFAULT_PUBLISHED = ['french-filter'] as const;

export const suite = data.suite as Suite;

/** Tous les plugins connus, y compris ceux qui ne sont pas publiés. */
export const ALL_PLUGINS = data.plugins as Plugin[];

/**
 * L'installateur de toute la suite, présenté comme un élément téléchargeable
 * au même titre qu'un plugin : même jeton, même email, même route, et une
 * clé R2 `suite/<version>/<fichier>`. Il se publie depuis /admin comme les
 * plugins, sous le slug « suite ».
 */
export const SUITE_SLUG = 'suite';
/** L'app Groove Knobs Connect dans la liste `published` de /admin (son interrupteur). */
export const CONNECT_PUBLISH_SLUG = 'connect';
export const SUITE_R2_FOLDER = 'groove-knobs';

export const SUITE: Plugin | null =
  suite.version && suite.downloads
    ? {
        slug: SUITE_SLUG,
        name: suite.name,
        version: suite.version,
        // Rangée dans R2 sous groove-knobs/<version>/ (et non suite/).
        r2Folder: SUITE_R2_FOLDER,
        mascot: '',
        // Palette du site : la suite n'a pas de couleurs propres.
        colors: { background: '#1F0E1A', accent: '#E8487E', accent2: '#EE6C3A', cream: '#F5E8CF' },
        tagline: suite.tagline,
        description: suite.tagline,
        features: { fr: suite.includes ?? [], en: suite.includes ?? [] },
        presets: [],
        downloads: suite.downloads,
      }
    : null;

export const isSuite = (slug: string) => slug === SUITE_SLUG;

/* ------------------------------------------------------------- VISUELS */
const BASE = '/images/plugins';

export const pluginImage = (slug: string, file: string) => `${BASE}/${slug}/${file}`;

/**
 * Visuel pour l'email : JPEG et non WebP, qu'Outlook Windows et les anciens
 * Apple Mail n'affichent pas. Même image que `og.webp`.
 */
export const pluginEmailImage = (slug: string) => `${BASE}/${slug}/og-email.jpg`;
export const suiteImage = (file: string) => `${BASE}/${file}`;

/**
 * Visuels recensés au build par scripts/build-plugin-states.mjs :
 * écrans de galerie et dimensions réelles de chaque image.
 */
type Manifeste = Record<
  string,
  { states: string[]; images: Record<string, number[]>; poses?: (string | number)[][] }
>;
const VISUELS = states as Manifeste;

/**
 * Dimensions réelles d'un visuel. Les fenêtres n'ont pas toutes le même
 * format (Kick Lock est en paysage), une taille en dur les déformerait.
 */
export function imageSize(slug: string, file: string): [number, number] {
  const taille = VISUELS[slug]?.images?.[file];
  return taille?.length === 2 ? [taille[0], taille[1]] : [840, 1040];
}

/**
 * Fenêtre en paysage (Kick Lock, 760 x 480) ou en portrait (les autres,
 * 420 x 520) : la mise en page n'est pas la même pour l'une et l'autre.
 */
export function heroIsLandscape(slug: string): boolean {
  const [w, h] = imageSize(slug, 'ui-hero.webp');
  return w > h;
}

/** Le visuel existe dans public/images/plugins/<slug>/ (recensé au build). */
export const hasImage = (slug: string, file: string): boolean => Boolean(VISUELS[slug]?.images?.[file]);

export type MascotPose = { file: string; width: number; height: number };

/**
 * Poses de la mascotte (poses/<n>.webp), recensées au build, dans l'ordre
 * numérique. Liste vide si le plugin n'en a pas.
 */
export const mascotPoses = (slug: string): MascotPose[] =>
  (VISUELS[slug]?.poses ?? []).map(([f, w, h]) => ({
    file: `poses/${f}`,
    width: Number(w),
    height: Number(h),
  }));

/** Libellés particuliers ; les autres sont dérivés du nom de fichier. */
const STATE_LABELS: Record<string, L> = {
  'ui-centre': { fr: 'Centre, son intact', en: 'Centre, untouched' },
  'ui-lp50': { fr: 'Passe-bas à 50 %', en: 'Low-pass at 50 %' },
  'ui-hp50': { fr: 'Passe-haut à 50 %', en: 'High-pass at 50 %' },
  'ui-curve': { fr: 'Courbe de ducking', en: 'Ducking curve' },
  'ui-explain': { fr: 'Chaque réglage expliqué', en: 'Every setting explained' },
  'ui-send': { fr: 'Kick Lock Send, sur le kick', en: 'Kick Lock Send, on the kick' },
  'ui-live': { fr: 'Mode LIVE', en: 'LIVE mode' },
  'ui-mono': { fr: 'MONO BELOW', en: 'MONO BELOW' },
  'ui-sidechain': { fr: 'PHASE éteint : sidechain simple', en: 'PHASE off: plain sidechain' },
};

/** « ui-25 » → « 25 % » ; « ui-gospel » → « Gospel ». */
function labelFromFile(file: string): L {
  const key = file.replace(/\.webp$/, '');
  if (STATE_LABELS[key]) return STATE_LABELS[key];
  const brut = key.replace(/^ui-/, '');
  const texte = /^\d+$/.test(brut)
    ? `${brut} %`
    : brut.charAt(0).toUpperCase() + brut.slice(1).replace(/-/g, ' ');
  return { fr: texte, en: texte };
}

export type UIState = { file: string; label: L; width: number; height: number };

export const uiStates = (slug: string): UIState[] =>
  (VISUELS[slug]?.states ?? []).map((file) => {
    const [width, height] = imageSize(slug, file);
    return { file, label: labelFromFile(file), width, height };
  });

/**
 * Galerie d'un plugin : celle de `gallery` (fichiers et légendes choisis par
 * le projet groove-knobs) quand elle existe, sinon les écrans `ui-*.webp`
 * trouvés au build, avec des légendes dérivées du nom de fichier.
 */
export function galleryOf(plugin: Plugin): UIState[] {
  if (!plugin.gallery?.length) return uiStates(plugin.slug);
  return plugin.gallery
    .filter((g) => VISUELS[plugin.slug]?.images?.[g.file]) // ignore un fichier absent
    .map((g) => {
      const [width, height] = imageSize(plugin.slug, g.file);
      return { file: g.file, label: g.caption, width, height };
    });
}

/* ------------------------------------------------------- DISPONIBILITÉ */
/**
 * Un OS est proposé dès qu'un fichier d'installation est déclaré.
 * `bytes` ne sert plus qu'à l'affichage : une taille inconnue n'empêche
 * pas le téléchargement, elle est simplement masquée.
 */
export const isOSAvailable = (plugin: Plugin, os: OS): boolean =>
  Boolean(plugin.downloads[os]?.file);

export const availableOS = (plugin: Plugin): OS[] =>
  (['macos', 'windows'] as OS[]).filter((os) => isOSAvailable(plugin, os));

/** Taille lisible : 36,2 Mo / 36.2 MB. */
export function formatBytes(bytes: number | null, lang: 'fr' | 'en'): string {
  if (!bytes) return '';
  const mb = bytes / 1_000_000;
  const n = mb.toFixed(1);
  return lang === 'fr' ? `${n.replace('.', ',')} Mo` : `${n} MB`;
}

export const OS_LABEL: Record<OS, string> = {
  macos: 'macOS',
  windows: 'Windows',
};

/** Dossier R2 du plugin : celui réglé dans /admin, sinon le slug. */
export const r2Folder = (plugin: Plugin): string =>
  (plugin.r2Folder ?? '').replace(/^\/+|\/+$/g, '') || plugin.slug;

/**
 * Clé du fichier dans le bucket R2, telle qu'elle est rangée :
 * `french-filter/0.1.0/FrenchFilter-0.1.0-macOS.pkg`
 * (`<dossier>/<version>/<fichier>`, le dossier valant le slug par défaut).
 */
export const r2Key = (plugin: Plugin, os: OS): string =>
  `${r2Folder(plugin)}/${plugin.version}/${plugin.downloads[os].file}`;

/* ------------------------------------------- ZIP DES BUNDLES (Connect, macOS) */
export const SHA256_RE = /^[0-9a-f]{64}$/;

/**
 * Nom du zip des bundles macOS : celui réglé dans /admin, sinon déduit du
 * .pkg (`KickLock-0.1.13-macOS.pkg` → `KickLock-0.1.13-macOS-bundles.zip`,
 * le nom écrit par scripts/make_installer_mac.sh). null sans .pkg.
 */
export function bundlesFile(plugin: Plugin): string | null {
  const d = plugin.downloads.macos;
  if (d?.bundles?.file) return d.bundles.file;
  if (!d?.file || !d.file.endsWith('-macOS.pkg')) return null;
  return d.file.replace(/-macOS\.pkg$/, '-macOS-bundles.zip');
}

/** Le zip est proposé à Connect : nom connu et SHA-256 renseigné. */
export const hasBundles = (plugin: Plugin): boolean =>
  isOSAvailable(plugin, 'macos') && Boolean(bundlesFile(plugin)) && SHA256_RE.test(plugin.downloads.macos.bundles?.sha256 ?? '');

/** Clé R2 du zip : à côté du .pkg, `<dossier>/<version>/<zip>`. */
export const r2BundlesKey = (plugin: Plugin): string | null => {
  const file = bundlesFile(plugin);
  return file ? `${r2Folder(plugin)}/${plugin.version}/${file}` : null;
};
