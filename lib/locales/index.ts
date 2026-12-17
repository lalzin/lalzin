/**
 * Langues du site.
 *
 * Le texte source est écrit en français et en anglais (objets `{ fr, en }`,
 * tables `{ fr: {...}, en: {...} }`). Les autres langues ne sont pas écrites
 * à la main dans le code : chacune a un dictionnaire `lib/locales/<code>.json`
 * qui associe le texte ANGLAIS à sa traduction.
 *
 * Conséquence voulue : si un texte change (dans le code ou dans /admin),
 * l'ancienne traduction n'est plus trouvée et le site affiche l'anglais,
 * jamais une traduction périmée. `npm run i18n:check` liste ce qui manque.
 *
 * Les dictionnaires sont chargés à la demande (un seul à la fois) par
 * `loadLocale`, appelé par le ContentProvider avant de changer de langue.
 */

export const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt'] as const;
export type Lang = (typeof LANGS)[number];
/** Langues dans lesquelles le texte source est écrit. */
export type BaseLang = 'fr' | 'en';
export type ExtraLang = Exclude<Lang, BaseLang>;

/** Nom de chaque langue dans sa propre langue (sélecteur). */
export const LANG_NAMES: Record<Lang, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  de: 'Deutsch',
  it: 'Italiano',
  pt: 'Português',
};

/** Locale pour les dates et les nombres. */
export const LANG_LOCALES: Record<Lang, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  es: 'es-ES',
  de: 'de-DE',
  it: 'it-IT',
  pt: 'pt-BR',
};

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v);

/** Langue source à utiliser là où seuls le français et l'anglais existent (emails, API, mini-jeu). */
export const baseLang = (lang: Lang): BaseLang => (lang === 'fr' ? 'fr' : 'en');

/* ---------------------------------------------------------- dictionnaires */

type Dict = Record<string, string>;
const dicts: Partial<Record<ExtraLang, Dict>> = {};

const loaders: Record<ExtraLang, () => Promise<{ default: Dict }>> = {
  es: () => import('./es.json'),
  de: () => import('./de.json'),
  it: () => import('./it.json'),
  pt: () => import('./pt.json'),
};

/** Charge le dictionnaire d'une langue (sans effet pour fr / en). */
export async function loadLocale(lang: Lang): Promise<void> {
  if (lang === 'fr' || lang === 'en' || dicts[lang]) return;
  const mod = await loaders[lang]();
  dicts[lang] = mod.default;
}

/** Traduit une chaîne anglaise ; repli sur l'anglais si elle manque au dictionnaire. */
export function translate(en: string, lang: Lang): string {
  if (lang === 'fr' || lang === 'en' || !en) return en;
  return dicts[lang]?.[en] ?? en;
}

/* ------------------------------------------------- tables { fr, en } */

const deepCache = new WeakMap<object, Partial<Record<ExtraLang, unknown>>>();

function translateDeep<T>(value: T, lang: ExtraLang): T {
  if (typeof value === 'string') return translate(value, lang) as T;
  if (Array.isArray(value)) return value.map((v) => translateDeep(v, lang)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = translateDeep(v, lang);
    return out as T;
  }
  return value; // nombres, booléens, fonctions : inchangés
}

/**
 * Version d'une table `{ fr, en }` dans la langue voulue. Pour les autres
 * langues, la version anglaise est traduite chaîne par chaîne (résultat mis
 * en cache tant que le dictionnaire ne change pas).
 */
export function byLang<T extends { fr: unknown; en: unknown }>(table: T, lang: Lang): T['fr'] | T['en'] {
  if (lang === 'fr') return table.fr;
  if (lang === 'en') return table.en;
  const en = (table.en ?? table.fr) as T['en'];
  if (en === null || typeof en !== 'object') return translateDeep(en, lang);
  if (!dicts[lang]) return en;
  let entry = deepCache.get(en as object);
  if (!entry) deepCache.set(en as object, (entry = {}));
  if (!(lang in entry)) entry[lang] = translateDeep(en, lang);
  return entry[lang] as T['en'];
}

/** Choix bilingue en ligne : `tx({ fr: '…', en: '…' }, lang)`. */
export const tx = (l: { fr: string; en: string }, lang: Lang): string =>
  lang === 'fr' ? l.fr : translate(l.en || l.fr, lang);

/* ------------------------------------------------------- détection */

/** Langues parlées par pays (code ISO), la plus courante d'abord. Les pays absents → anglais. */
const COUNTRY_LANGS: Record<string, Lang[]> = {
  // Français
  FR: ['fr'], MC: ['fr'], LU: ['fr', 'de'], BE: ['fr', 'de', 'en'], CH: ['de', 'fr', 'it'],
  RE: ['fr'], GP: ['fr'], MQ: ['fr'], GF: ['fr'], YT: ['fr'], NC: ['fr'], PF: ['fr'], PM: ['fr'],
  BL: ['fr'], MF: ['fr'], WF: ['fr'],
  SN: ['fr'], CI: ['fr'], ML: ['fr'], BF: ['fr'], NE: ['fr'], GN: ['fr'], BJ: ['fr'], TG: ['fr'],
  CM: ['fr', 'en'], GA: ['fr'], CG: ['fr'], CD: ['fr'], CF: ['fr'], TD: ['fr'], MG: ['fr'],
  DJ: ['fr'], KM: ['fr'], BI: ['fr'], RW: ['fr', 'en'], HT: ['fr'], MA: ['fr'], DZ: ['fr'],
  TN: ['fr'], LB: ['fr', 'en'], MU: ['en', 'fr'], SC: ['en', 'fr'], VU: ['en', 'fr'],
  CA: ['en', 'fr'],
  // Espagnol
  ES: ['es'], MX: ['es'], AR: ['es'], CO: ['es'], CL: ['es'], PE: ['es'], VE: ['es'], EC: ['es'],
  GT: ['es'], CU: ['es'], BO: ['es'], DO: ['es'], HN: ['es'], PY: ['es'], SV: ['es'], NI: ['es'],
  CR: ['es'], PA: ['es'], UY: ['es'], PR: ['es', 'en'], GQ: ['es'], AD: ['es', 'fr'],
  // Allemand
  DE: ['de'], AT: ['de'], LI: ['de'],
  // Italien
  IT: ['it'], SM: ['it'], VA: ['it'],
  // Portugais
  PT: ['pt'], BR: ['pt'], AO: ['pt'], MZ: ['pt'], CV: ['pt'], GW: ['pt'], ST: ['pt'], TL: ['pt'],
};

/**
 * Langue à proposer à un premier visiteur : parmi les langues du pays, celle
 * que préfère son navigateur (Suisse, Belgique, Canada…), sinon la première
 * du pays. Pays inconnu : langue du navigateur si on l'a, sinon anglais.
 */
export function detectLang(country: string | null | undefined, browserLangs: readonly string[]): Lang {
  const browser = browserLangs.map((l) => l.slice(0, 2).toLowerCase()).filter(isLang);
  const candidates = country ? COUNTRY_LANGS[country.toUpperCase()] : undefined;
  if (candidates?.length) return browser.find((l) => candidates.includes(l)) ?? candidates[0];
  return browser[0] ?? 'en';
}
