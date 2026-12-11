/**
 * Boutons cliquables de la fenêtre du plugin, en haut de page : un clic sur
 * un bouton de la capture affiche la vraie capture de l'écran qu'il ouvre
 * (le panneau ROOM de Ballroom, les effets de Crackle, les moteurs de
 * Slapper…). Rien n'est simulé : ce ne sont que les captures existantes.
 *
 * Zones en % de la capture : [gauche, haut, droite, bas], relevées sur les
 * images de public/images/plugins/<slug>/ (même taille pour tous les écrans
 * d'un plugin).
 *
 * `bascule` : un second clic sur le bouton referme (retour à l'écran
 * principal), comme un panneau ou un interrupteur. `groupe` : écrans pour
 * lesquels le bouton compte comme « ouvert » (onglets d'un même panneau).
 * Sans bascule, le bouton choisit son écran (onglets, moteurs, formes).
 */

type L = { fr: string; en: string };
export const HERO = 'ui-hero.webp';

export type Zone = {
  r: [number, number, number, number];
  vers: string;
  nom: L;
  bascule?: boolean;
  groupe?: string[];
  /** Le bouton n'existe que sur ces écrans (onglets d'un panneau ouvert). */
  sur?: string[];
};

export type Ecrans = {
  zones: Zone[];
  /** Les flèches de preset font défiler ces écrans (écran principal compris). */
  presets?: { gauche: Zone['r']; droite: Zone['r']; ecrans: string[] };
};

/** Flèches de preset des fenêtres « portrait » (canevas 420 x 520). */
const FLECHES_PORTRAIT = { gauche: [2, 91, 15.5, 99] as Zone['r'], droite: [84.5, 91, 98, 99] as Zone['r'] };

export const ECRANS: Record<string, Ecrans> = {
  ballroom: {
    zones: [
      {
        r: [81, 80, 98, 87],
        vers: 'ui-room.webp',
        nom: { fr: 'ROOM : le panneau de la salle', en: 'ROOM: the room panel' },
        bascule: true,
        groupe: ['ui-room.webp', 'ui-late.webp'],
      },
      {
        r: [5.5, 15.5, 34, 21],
        vers: 'ui-room.webp',
        nom: { fr: 'Onglet MAIN', en: 'MAIN tab' },
        sur: ['ui-room.webp', 'ui-late.webp'],
      },
      {
        r: [65.5, 15.5, 94, 21],
        vers: 'ui-late.webp',
        nom: { fr: 'Onglet LATE', en: 'LATE tab' },
        sur: ['ui-room.webp', 'ui-late.webp'],
      },
    ],
    presets: { ...FLECHES_PORTRAIT, ecrans: [HERO, 'ui-mirror.webp'] },
  },
  crackle: {
    zones: [
      {
        r: [86, 80, 97.5, 85.5],
        vers: 'ui-effects.webp',
        nom: { fr: '« … » : tous les effets', en: '“…”: every effect' },
        bascule: true,
      },
    ],
    presets: { ...FLECHES_PORTRAIT, ecrans: [HERO, 'ui-radio.webp', 'ui-crushed.webp'] },
  },
  slapper: {
    zones: [
      { r: [2, 15.8, 19, 21.2], vers: HERO, nom: { fr: 'Moteur STRING', en: 'STRING engine' } },
      { r: [2, 21.4, 19, 26.7], vers: 'ui-analog.webp', nom: { fr: 'Moteur ANALOG', en: 'ANALOG engine' } },
      { r: [2, 26.9, 19, 32], vers: 'ui-fm.webp', nom: { fr: 'Moteur FM', en: 'FM engine' } },
      { r: [2, 32.2, 19, 37.4], vers: 'ui-pulse.webp', nom: { fr: 'Moteur PULSE', en: 'PULSE engine' } },
    ],
  },
  'daft-chunk': {
    zones: [
      { r: [39.6, 47.4, 46.3, 51.2], vers: 'ui-sound.webp', nom: { fr: 'Onglet SOUND', en: 'SOUND tab' } },
      { r: [46.3, 47.4, 52.2, 51.2], vers: 'ui-slice.webp', nom: { fr: 'Onglet SLICE', en: 'SLICE tab' } },
      { r: [52.2, 47.4, 62.1, 51.2], vers: HERO, nom: { fr: 'Onglet SEQUENCE', en: 'SEQUENCE tab' } },
      { r: [62.1, 47.4, 66.2, 51.2], vers: 'ui-fx.webp', nom: { fr: 'Onglet FX', en: 'FX tab' } },
    ],
  },
  'head-spin': {
    zones: [
      { r: [2.3, 59.5, 8, 68.8], vers: HERO, nom: { fr: 'Forme : rond', en: 'Shape: circle' } },
      { r: [2.3, 69.8, 8, 79], vers: 'ui-eight.webp', nom: { fr: 'Forme : huit', en: 'Shape: figure eight' } },
      { r: [13.6, 69.8, 19.2, 79], vers: 'ui-custom.webp', nom: { fr: 'Forme dessinée', en: 'Drawn shape' } },
    ],
    presets: { gauche: [27, 91.5, 34.5, 98.5], droite: [67.5, 91.5, 75, 98.5], ecrans: [HERO, 'ui-behind.webp'] },
  },
  'kick-lock': {
    zones: [
      {
        r: [64.3, 58, 75.5, 63.8],
        vers: 'ui-sidechain.webp',
        nom: { fr: 'PHASE : éteint, sidechain simple', en: 'PHASE: off, plain sidechain' },
        bascule: true,
      },
      {
        r: [64.3, 72.6, 75.5, 78.4],
        vers: 'ui-live.webp',
        nom: { fr: 'PRECISE / LIVE', en: 'PRECISE / LIVE' },
        bascule: true,
      },
      {
        r: [77.3, 59.6, 88, 64.8],
        vers: 'ui-curve.webp',
        nom: { fr: 'SHAPE : courbe de ducking', en: 'SHAPE: ducking curve' },
        bascule: true,
      },
      {
        r: [78, 15.5, 87, 30.5],
        vers: 'ui-explain.webp',
        nom: { fr: 'TARGET : chaque réglage expliqué', en: 'TARGET: every setting explained' },
        bascule: true,
      },
      {
        r: [6.8, 83, 20, 88],
        vers: 'ui-mono.webp',
        nom: { fr: 'MONO BELOW', en: 'MONO BELOW' },
        bascule: true,
      },
    ],
  },
  'sing-it-back': {
    zones: [
      {
        r: [1.8, 58.6, 20.4, 62.8],
        vers: 'ui-gospel.webp',
        nom: { fr: 'STYLE : Gospel', en: 'STYLE: Gospel' },
        bascule: true,
      },
    ],
  },
};
