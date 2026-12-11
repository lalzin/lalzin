/**
 * Position du grand knob sur chaque ui-hero.webp, relevée dans le code des
 * plugins (projet groove-knobs) :
 *  - groove_core/ui/OneKnobEditor.cpp : canevas 420 x 520, knob de 262 px
 *    centré en (210, 345) ;
 *  - BigKnob.cpp : anneau à (côté / 2 - 23), corps à (anneau - 22),
 *    anneau de 14 px, course de -135° à +135° ;
 *  - Kick Lock et Head Spin (canevas 760 x 480), Daft Chunk et Hands Up (860 x 660)
 *    placent leur knob eux-mêmes (placeMascotAndKnob).
 * Puis vérifiée à l'œil sur chaque image (rognages du corps et de l'anneau).
 *
 * `v0` : valeur affichée sur la capture (lue sur l'arc), pour que le corps
 * découpé tourne à partir de sa vraie position.
 * Un plugin absent de cette table n'a pas de knob interactif.
 */
export type KnobSpec = {
  /** Largeur du canevas du plugin (l'image est un multiple de ce canevas). */
  canvasW: number;
  cx: number;
  cy: number;
  /** Côté du composant BigKnob dans le canevas. */
  side: number;
  /** Rayon du corps, quand le plugin le dessine autrement (Daft Chunk). */
  body?: number;
  v0: number;
  bipolar?: boolean;
};

const STANDARD = { canvasW: 420, cx: 210, cy: 345, side: 262 };

export const KNOBS: Record<string, KnobSpec> = {
  'french-filter': { ...STANDARD, v0: 0.5, bipolar: true },
  'boogie-trio': { ...STANDARD, v0: 0.76 },
  backwash: { ...STANDARD, v0: 0.94 },
  'pew-pew': { ...STANDARD, v0: 0.8 },
  'sing-it-back': { ...STANDARD, v0: 0.78 },
  slapper: { ...STANDARD, v0: 0.82 },
  crackle: { ...STANDARD, v0: 0.28 },
  ballroom: { ...STANDARD, v0: 0.62 },
  'kick-lock': { canvasW: 760, cx: 391, cy: 352, side: 176, v0: 1 },
  'head-spin': { canvasW: 760, cx: 380, cy: 372, side: 146, v0: 1 },
  'daft-chunk': { canvasW: 860, cx: 260, cy: 404, side: 124, body: 14, v0: 0.5 },
  // HYPE (HandsUpEditor : layout::knobCentre 420, 240 ; knobSize 214), à 0 sur la capture
  'hands-up': { canvasW: 860, cx: 420, cy: 240, side: 214, v0: 0 },
};

export const RING_WIDTH = 14;
const START = -135;
const COURSE = 270;

/** Géométrie du knob en pixels de l'image (largeur `imageW`). */
export function knobGeometry(spec: KnobSpec, imageW: number) {
  const k = imageW / spec.canvasW;
  const ring = spec.side / 2 - 23;
  const body = spec.body ?? ring - 22;
  return { cx: spec.cx * k, cy: spec.cy * k, ring: ring * k, body: body * k, ringW: RING_WIDTH * k, k };
}

/** Angle (degrés, 0 = en haut, sens horaire) pour une valeur 0..1. */
export const angleFor = (v: number) => START + COURSE * v;

/** Arc SVG le long de l'anneau, de la valeur a à la valeur b. */
export function arcPath(cx: number, cy: number, r: number, a: number, b: number): string {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi - lo < 0.002) return '';
  const p = (v: number) => {
    const t = ((angleFor(v) - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`;
  };
  const grand = (hi - lo) * COURSE > 180 ? 1 : 0;
  return `M${p(lo)} A${r.toFixed(2)} ${r.toFixed(2)} 0 ${grand} 1 ${p(hi)}`;
}

/** Libellé de la valeur : « 62 % », ou pour French Filter « LP 40 % » / « Centre » / « HP 30 % ». */
export function valueLabel(v: number, bipolar: boolean | undefined, centre: string): string {
  if (!bipolar) return `${Math.round(v * 100)} %`;
  const b = v * 2 - 1;
  if (Math.abs(b) < 0.03) return centre;
  return `${b < 0 ? 'LP' : 'HP'} ${Math.round(Math.abs(b) * 100)} %`;
}

/**
 * Petite source de vérité partagée (valeur du knob) sans état React :
 * le knob, l'onde de sortie et la mascotte s'y abonnent et se mettent à
 * jour eux-mêmes, image par image, sans rendu React.
 */
export type KnobStore = {
  get: () => number;
  set: (v: number) => void;
  subscribe: (fn: (v: number) => void) => () => void;
};

export function createKnobStore(initial: number): KnobStore {
  let value = initial;
  const fns = new Set<(v: number) => void>();
  return {
    get: () => value,
    set: (v) => {
      const n = Math.min(1, Math.max(0, v));
      if (n === value) return;
      value = n;
      fns.forEach((f) => f(n));
    },
    subscribe: (fn) => {
      fns.add(fn);
      return () => fns.delete(fn);
    },
  };
}
