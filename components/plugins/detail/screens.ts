/**
 * Boutons cliquables de la fenêtre du plugin, en haut de page : un clic sur
 * un bouton de la capture affiche la vraie capture de l'écran qu'il ouvre
 * (le panneau ROOM de Ballroom, les effets de Crackle, les moteurs de
 * Slapper…). Rien n'est simulé : ce ne sont que les captures existantes.
 *
 * Zones en % de la capture : [gauche, haut, droite, bas], calculées sur les
 * vrais composants de l'éditeur (bounds-<écran>.txt écrits par les outils de
 * captures du projet groove-knobs, `<plugin>_screenshots --web`), pas à
 * l'œil. Même taille pour tous les écrans d'un plugin, et chaque écran est
 * rendu dans l'état du hero : seul le panneau ouvert change.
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

/**
 * Un écran au format de la capture principale se pose sur elle ; un écran
 * d'un autre format (la page STUDIO de Backwash, 860 x 616, à côté de sa
 * page EFFECT, 420 x 676) s'affiche dans son propre cadre, centré sur la
 * place de la fenêtre. Ses zones sont en % de sa propre capture, et le
 * knob et les flèches de preset de la fenêtre principale n'y sont pas.
 */

/**
 * Écrans dont le panneau recouvre le grand knob : on n'y pose pas le knob
 * manipulable. Sur tous les autres (onglets, formes, moteurs, presets,
 * explications), le knob reste visible et continue de tourner.
 */
const PANNEAUX = new Set(['ui-fx.webp', 'ui-roll.webp', 'ui-pads.webp', 'ui-mix.webp', 'ui-render.webp', 'ui-room.webp', 'ui-room-early.webp', 'ui-room-late.webp', 'ui-effects.webp', 'ui-voices.webp', 'ui-advanced.webp', 'ui-settings.webp']);
export const knobVisible = (ecran: string) => !PANNEAUX.has(ecran);

/** Flèches de preset des fenêtres « portrait » (canevas 420 x 520, PresetBar). */
const FLECHES_PORTRAIT = {
  gauche: [3.57, 91.92, 14.52, 98.46] as Zone['r'],
  droite: [85.48, 91.92, 96.43, 98.46] as Zone['r'],
};

/** Le bouton « … » des fenêtres portrait (362, 418, 46 x 26). */
const PLUS: Zone['r'] = [86.19, 80.38, 97.14, 85.38];

/* Head Spin : la grille SHAPE (4 x 2 cases, canevas 760 x 480). */
const HS_X = [1.84, 7.57, 13.29, 19.01, 24.74];
const HS_Y = [58.96, 69.06, 79.17];
const caseHs = (k: number): Zone['r'] => [HS_X[k % 4], HS_Y[Math.floor(k / 4)], HS_X[(k % 4) + 1], HS_Y[Math.floor(k / 4) + 1]];
const HS_FORMES = [
  'ui-shape-oval.webp',
  'ui-shape-triangle.webp',
  'ui-shape-square.webp',
  'ui-shape-eight.webp',
  'ui-shape-star.webp',
];
/** Écrans Head Spin dans l'état du hero (Merry-Go-Round) : la grille y mène. */
const HS_ETAT_HERO = [HERO, ...HS_FORMES, 'ui-custom.webp', 'ui-draw.webp'];

/* Slapper : la colonne ENGINE (8, 66, 74 x 132 ; légende de 13 px, 4 cases). */
const SL_Y = [15.19, 20.91, 26.63, 32.36, 38.08];
const moteur = (i: number): Zone['r'] => [1.9, SL_Y[i], 19.52, SL_Y[i + 1]];
const SL_MOTEURS = [HERO, 'ui-engine-analog.webp', 'ui-engine-fm.webp', 'ui-engine-pulse.webp'];

/* Backwash : page EFFECT (420 x 676, le hero) et page STUDIO (860 x 616). */
const BW_EFFECT = [HERO, 'ui-tape-dub.webp', 'ui-heaven-rise.webp', 'ui-phone-call.webp', 'ui-dark-dive.webp', 'ui-fuzz-slam.webp'];
const BW_RISER = 'ui-studio-riser.webp';
const BW_FXONLY = 'ui-studio-fxonly.webp';
const BW_REC = 'ui-studio-rec.webp';
const BW_STUDIO = [
  BW_RISER,
  'ui-studio-stutter.webp',
  'ui-studio-throw.webp',
  'ui-studio-swell.webp',
  BW_REC,
  BW_FXONLY,
];
/** Les quatre modes du studio (rangée sous la forme d'onde). */
const BW_X = [
  [1.63, 13.02],
  [13.95, 26.28],
  [27.21, 38.6],
  [39.53, 50.93],
];
const modeBw = (i: number): Zone['r'] => [BW_X[i][0], 46.43, BW_X[i][1], 51.3];

export const ECRANS: Record<string, Ecrans> = {
  backwash: {
    zones: [
      // (les modes d'abord : leur nom légende l'écran affiché)
      {
        r: modeBw(0),
        vers: BW_RISER,
        nom: { fr: 'RISER : la reverb inversée du mot monte jusqu’au DROP', en: 'RISER: the word’s reverse reverb rises to the DROP' },
        sur: BW_STUDIO,
      },
      {
        r: modeBw(1),
        vers: 'ui-studio-stutter.webp',
        nom: { fr: 'STUTTER : le mot répété sur la grille', en: 'STUTTER: the word repeated on the grid' },
        sur: BW_STUDIO,
      },
      {
        r: modeBw(2),
        vers: 'ui-studio-throw.webp',
        nom: { fr: 'THROW : la fin de phrase en échos au tempo', en: 'THROW: the end of the phrase in tempo echoes' },
        sur: BW_STUDIO,
      },
      {
        r: modeBw(3),
        vers: 'ui-studio-swell.webp',
        nom: { fr: 'SWELL : le son de la page EFFECT rendu sur un mot', en: 'SWELL: the EFFECT page’s sound rendered on a word' },
        sur: BW_STUDIO,
      },
      {
        r: [21.19, 9.17, 39.05, 13.31],
        vers: BW_RISER,
        nom: { fr: 'STUDIO : fabrique un WAV à partir d’un mot', en: 'STUDIO: build a WAV from a word' },
        sur: BW_EFFECT,
      },
      {
        r: [1.63, 10.06, 10.35, 14.61],
        vers: HERO,
        nom: { fr: 'EFFECT : le souffle en direct', en: 'EFFECT: the live swell' },
        sur: BW_STUDIO,
      },
      {
        r: [79.77, 11.36, 89.07, 15.58],
        vers: BW_REC,
        nom: { fr: 'REC : enregistre depuis la prochaine mesure', en: 'REC: records from the next bar' },
        sur: BW_STUDIO.filter((f) => f !== BW_REC),
      },
      {
        r: [79.77, 11.36, 89.07, 15.58],
        vers: BW_RISER,
        nom: { fr: 'STOP : ce qui est enregistré devient la prise', en: 'STOP: what was recorded becomes the take' },
        sur: [BW_REC],
      },
      {
        r: [66.28, 77.27, 79.3, 84.09],
        vers: BW_FXONLY,
        nom: { fr: 'EXPORT FX ONLY : le WAV sans le son d’origine', en: 'EXPORT FX ONLY: the WAV without the original sound' },
        sur: [BW_RISER],
      },
      {
        r: [66.28, 77.27, 79.3, 84.09],
        vers: BW_RISER,
        nom: { fr: 'EXPORT ALL : avec le son d’origine', en: 'EXPORT ALL: with the original sound' },
        sur: [BW_FXONLY],
      },
    ],
    presets: {
      gauche: [3.57, 70.71, 14.52, 75.74],
      droite: [85.48, 70.71, 96.43, 75.74],
      ecrans: BW_EFFECT,
    },
  },
  ballroom: {
    zones: [
      {
        r: [80, 79.62, 99.52, 87.31],
        vers: 'ui-room.webp',
        nom: { fr: 'ROOM : le panneau de la salle', en: 'ROOM: the room panel' },
        bascule: true,
        groupe: ['ui-room.webp', 'ui-room-early.webp', 'ui-room-late.webp'],
      },
      {
        r: [5.48, 15.77, 34.05, 20.77],
        vers: 'ui-room.webp',
        nom: { fr: 'Onglet MAIN : déclin, MODE, CLEAR', en: 'MAIN tab: decay, MODE, CLEAR' },
        sur: ['ui-room.webp', 'ui-room-early.webp', 'ui-room-late.webp'],
      },
      {
        r: [35.48, 15.77, 64.05, 20.77],
        vers: 'ui-room-early.webp',
        nom: { fr: 'Onglet EARLY : premières réflexions', en: 'EARLY tab: early reflections' },
        sur: ['ui-room.webp', 'ui-room-early.webp', 'ui-room-late.webp'],
      },
      {
        r: [65.48, 15.77, 94.05, 20.77],
        vers: 'ui-room-late.webp',
        nom: { fr: 'Onglet LATE : la queue, FREEZE', en: 'LATE tab: the tail, FREEZE' },
        sur: ['ui-room.webp', 'ui-room-early.webp', 'ui-room-late.webp'],
      },
    ],
    presets: { ...FLECHES_PORTRAIT, ecrans: [HERO, 'ui-mirror.webp'] },
  },
  'boogie-trio': {
    zones: [
      {
        r: PLUS,
        vers: 'ui-settings.webp',
        nom: { fr: '« … » : tous les réglages', en: '“…”: every setting' },
        bascule: true,
        sur: [HERO, 'ui-settings.webp'],
      },
      {
        r: [88.1, 11.35, 94.29, 15.96],
        vers: HERO,
        nom: { fr: 'Fermer le panneau', en: 'Close the panel' },
        sur: ['ui-settings.webp'],
      },
    ],
  },
  crackle: {
    zones: [
      {
        r: PLUS,
        vers: 'ui-effects.webp',
        nom: { fr: '« … » : tous les effets', en: '“…”: every effect' },
        bascule: true,
      },
    ],
    presets: { ...FLECHES_PORTRAIT, ecrans: [HERO, 'ui-radio.webp', 'ui-crushed.webp'] },
  },
  'pew-pew': {
    zones: [
      {
        r: [4.29, 47.69, 15.24, 52.69],
        vers: 'ui-settings.webp',
        nom: { fr: '« … » : tous les réglages', en: '“…”: every setting' },
        sur: [HERO],
      },
      // (ouvert, le bouton passe dans le coin du panneau et le referme de là)
      {
        r: [3.81, 10.77, 14.76, 15.38],
        vers: HERO,
        nom: { fr: '« … » : fermer le panneau', en: '“…”: close the panel' },
        sur: ['ui-settings.webp'],
      },
    ],
  },
  slapper: {
    zones: [
      { r: moteur(0), vers: HERO, nom: { fr: 'Moteur STRING', en: 'STRING engine' }, sur: SL_MOTEURS },
      { r: moteur(1), vers: 'ui-engine-analog.webp', nom: { fr: 'Moteur ANALOG', en: 'ANALOG engine' }, sur: SL_MOTEURS },
      { r: moteur(2), vers: 'ui-engine-fm.webp', nom: { fr: 'Moteur FM', en: 'FM engine' }, sur: SL_MOTEURS },
      { r: moteur(3), vers: 'ui-engine-pulse.webp', nom: { fr: 'Moteur PULSE', en: 'PULSE engine' }, sur: SL_MOTEURS },
      {
        r: PLUS,
        vers: 'ui-settings.webp',
        nom: { fr: '« … » : tous les réglages', en: '“…”: every setting' },
        bascule: true,
        sur: [HERO, 'ui-settings.webp'],
      },
    ],
  },
  /* Hands Up : les onglets du panneau central, toujours visibles (bounds-*.txt). */
  'hands-up': {
    zones: [
      { r: [25.23, 13.64, 32.91, 17.27], vers: HERO, nom: { fr: 'Onglet MAIN', en: 'MAIN tab' } },
      { r: [33.14, 13.64, 40.81, 17.27], vers: 'ui-fx.webp', nom: { fr: 'Onglet FX', en: 'FX tab' } },
      { r: [41.05, 13.64, 48.72, 17.27], vers: 'ui-roll.webp', nom: { fr: 'Onglet ROLL', en: 'ROLL tab' } },
      { r: [48.95, 13.64, 56.63, 17.27], vers: 'ui-pads.webp', nom: { fr: 'Onglet PADS', en: 'PADS tab' } },
      { r: [56.86, 13.64, 64.53, 17.27], vers: 'ui-mix.webp', nom: { fr: 'Onglet MIX', en: 'MIX tab' } },
      { r: [64.77, 13.64, 72.44, 17.27], vers: 'ui-render.webp', nom: { fr: 'Onglet RENDER', en: 'RENDER tab' } },
    ],
  },
  'daft-chunk': {
    zones: [
      { r: [39.53, 47.58, 45.81, 50.91], vers: 'ui-tab-sound.webp', nom: { fr: 'Onglet SOUND', en: 'SOUND tab' } },
      { r: [46.16, 47.58, 51.98, 50.91], vers: 'ui-tab-slice.webp', nom: { fr: 'Onglet SLICE', en: 'SLICE tab' } },
      { r: [52.33, 47.58, 61.4, 50.91], vers: HERO, nom: { fr: 'Onglet SEQUENCE', en: 'SEQUENCE tab' } },
      { r: [61.74, 47.58, 66.16, 50.91], vers: 'ui-tab-fx.webp', nom: { fr: 'Onglet FX', en: 'FX tab' } },
    ],
  },
  'head-spin': {
    zones: [
      { r: caseHs(0), vers: HERO, nom: { fr: 'Forme : rond', en: 'Shape: circle' }, sur: HS_ETAT_HERO },
      { r: caseHs(1), vers: HS_FORMES[0], nom: { fr: 'Forme : ovale', en: 'Shape: oval' }, sur: HS_ETAT_HERO },
      { r: caseHs(2), vers: HS_FORMES[1], nom: { fr: 'Forme : triangle', en: 'Shape: triangle' }, sur: HS_ETAT_HERO },
      { r: caseHs(3), vers: HS_FORMES[2], nom: { fr: 'Forme : carré', en: 'Shape: square' }, sur: HS_ETAT_HERO },
      { r: caseHs(4), vers: HS_FORMES[3], nom: { fr: 'Forme : huit', en: 'Shape: figure eight' }, sur: HS_ETAT_HERO },
      { r: caseHs(5), vers: HS_FORMES[4], nom: { fr: 'Forme : étoile', en: 'Shape: star' }, sur: HS_ETAT_HERO },
      { r: caseHs(6), vers: 'ui-custom.webp', nom: { fr: 'Forme dessinée', en: 'Drawn shape' }, sur: HS_ETAT_HERO },
      {
        r: caseHs(7),
        vers: 'ui-draw.webp',
        nom: { fr: 'Crayon : dessine le trajet', en: 'Pencil: draw the path' },
        bascule: true,
        sur: HS_ETAT_HERO,
      },
      // CUSTOM s'allume quand le mouvement change ; un clic rend celui du preset
      {
        r: [12.63, 91.67, 24.74, 98.75],
        vers: HERO,
        nom: { fr: 'CUSTOM : retour au mouvement du preset', en: 'CUSTOM: back to the preset’s motion' },
        sur: [...HS_FORMES, 'ui-custom.webp'],
      },
    ],
    presets: {
      gauche: [26.97, 91.67, 33.03, 98.75],
      droite: [66.97, 91.67, 73.03, 98.75],
      ecrans: [HERO, 'ui-behind.webp'],
    },
  },
  'kick-lock': {
    zones: [
      {
        r: [64.21, 57.92, 75.53, 64.58],
        vers: 'ui-sidechain.webp',
        nom: { fr: 'PHASE : éteint, sidechain simple', en: 'PHASE: off, plain sidechain' },
        bascule: true,
      },
      {
        r: [64.21, 72.92, 75.53, 78.33],
        vers: 'ui-live.webp',
        nom: { fr: 'PRECISE / LIVE', en: 'PRECISE / LIVE' },
        bascule: true,
      },
      {
        r: [77.63, 57.08, 87.89, 65],
        vers: 'ui-curve.webp',
        nom: { fr: 'SHAPE : courbe de ducking', en: 'SHAPE: ducking curve' },
        bascule: true,
      },
      // les knobs du haut s'expliquent sur l'oscilloscope quand on les tourne
      {
        r: [78.42, 15.83, 86.84, 30],
        vers: 'ui-explain.webp',
        nom: { fr: 'TARGET expliqué', en: 'TARGET explained' },
        bascule: true,
      },
      {
        r: [89.47, 15.83, 97.89, 30],
        vers: 'ui-explain-offset.webp',
        nom: { fr: 'OFFSET expliqué', en: 'OFFSET explained' },
        bascule: true,
      },
      {
        r: [78.42, 33.33, 86.84, 47.5],
        vers: 'ui-explain-subcut.webp',
        nom: { fr: 'SUB CUT expliqué', en: 'SUB CUT explained' },
        bascule: true,
      },
      {
        r: [89.47, 33.33, 97.89, 47.5],
        vers: 'ui-explain-wavestart.webp',
        nom: { fr: 'WAVE START expliqué', en: 'WAVE START explained' },
        bascule: true,
      },
      {
        r: [6.71, 80.42, 19.87, 88.33],
        vers: 'ui-mono.webp',
        nom: { fr: 'MONO BELOW', en: 'MONO BELOW' },
        bascule: true,
      },
    ],
  },
  'sing-it-back': {
    zones: [
      {
        r: [78.57, 74.23, 97.62, 79.23],
        vers: 'ui-voices.webp',
        nom: { fr: 'VOICES : réglage voix par voix', en: 'VOICES: voice by voice' },
        sur: [HERO, 'ui-advanced.webp'],
      },
      {
        r: PLUS,
        vers: 'ui-advanced.webp',
        nom: { fr: '« … » : les réglages de la foule', en: '“…”: the crowd settings' },
        bascule: true,
        sur: [HERO, 'ui-advanced.webp'],
      },
      {
        r: [90, 12.5, 96.19, 17.12],
        vers: HERO,
        nom: { fr: 'Fermer le panneau VOICES', en: 'Close the VOICES panel' },
        sur: ['ui-voices.webp'],
      },
      {
        r: [1.43, 55.77, 20.48, 63.08],
        vers: 'ui-gospel.webp',
        nom: { fr: 'STYLE : Gospel', en: 'STYLE: Gospel' },
        bascule: true,
        sur: [HERO, 'ui-gospel.webp'],
      },
    ],
  },
};
