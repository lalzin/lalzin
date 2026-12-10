'use client';

import { useEffect, useId, useRef } from 'react';
import type { KnobStore } from './knobs';

/**
 * Le signal qui traverse le plugin : à gauche le son d'entrée (ou les notes
 * MIDI pour un instrument), à droite le son transformé, dans les couleurs
 * du plugin. Les deux défilent vers la droite en boucle (.gk-flow) ; la
 * fenêtre du plugin est posée par-dessus, au centre.
 *
 * Tout est calculé ici en SVG : aucune image, aucune dépendance. Chaque
 * forme est périodique sur BOUCLE unités, ce qui rend la boucle invisible.
 */

const W = 1200;
const H = 240;
const MID = H / 2;
const AMP = 78;
const BOUCLE = 200;
const DEMI = W / 2;

export type Forme =
  'sweep' | 'duck' | 'swell' | 'lofi' | 'layers' | 'pan' | 'zap' | 'pluck' | 'tail' | 'chop' | 'generic';

/** La transformation montrée dépend du plugin ; « generic » pour un nouveau venu. */
export const FORME: Record<string, Forme> = {
  'french-filter': 'sweep',
  'kick-lock': 'duck',
  backwash: 'swell',
  crackle: 'lofi',
  'sing-it-back': 'layers',
  'boogie-trio': 'layers',
  'head-spin': 'pan',
  'pew-pew': 'zap',
  slapper: 'pluck',
  ballroom: 'tail',
  'daft-chunk': 'chop',
};

const TAU = Math.PI * 2;
const mod = (x: number, m: number) => ((x % m) + m) % m;
const sin = (x: number, periode: number, phase = 0) => Math.sin((TAU * x) / periode + phase);
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Tracé d'une fonction f(x) dans [-1, 1], de x0 à x1, centré sur `centre`. */
function trace(f: (x: number) => number, x0: number, x1: number, centre = MID, amp = AMP, pas = 2): string {
  let d = '';
  for (let x = x0; x <= x1; x += pas) {
    d += `${d ? 'L' : 'M'}${r1(x)} ${r1(centre - f(x) * amp)}`;
  }
  return d;
}

/** Son d'entrée : une onde avec un peu d'harmoniques (pour que le filtre se voie). */
const entree = (x: number) => (0.5 * (sin(x, 50) + 0.35 * sin(x, 50 / 3) + 0.18 * sin(x, 10))) / 1.2;
/** Le même son, un peu plus fort : point de départ de la sortie (knob à 0). */
const sec = (x: number) => entree(x) * 1.3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Motif de gate du hacheur (Daft Chunk), 16 pas par boucle. */
const GATE = [1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1];
/** Craquements (Crackle) : positions dans la boucle. */
const CRAQUES = [37, 38, 121, 163, 164];

export type Ligne = { d: string; opacite: number; epaisseur: number };

/**
 * Sortie transformée pour une valeur de knob v (0..1). À 0, la sortie
 * reprend l'entrée ; plus v monte, plus la transformation est marquée.
 * French Filter est bipolaire : à gauche le passe-bas (les harmoniques
 * disparaissent), au centre le son intact, à droite le passe-haut (la
 * fondamentale s'efface). Le nombre de lignes ne dépend que de la forme.
 */
export function sortie(forme: Forme, v: number, x0 = DEMI - BOUCLE, x1 = W): Ligne[] {
  const une = (f: (x: number) => number, pas = 2): Ligne[] => [
    { d: trace(f, x0, x1, MID, AMP, pas), opacite: 1, epaisseur: 2.6 },
  ];
  switch (forme) {
    case 'sweep': {
      const b = v * 2 - 1;
      const fond = b > 0 ? 1 - 0.85 * b : 1;
      const harm = b < 0 ? 1 + b : 1 + 0.7 * b;
      const gain = b < 0 ? 1 - 0.2 * -b : 1;
      return une(
        (x) => (gain * 0.65 * (fond * sin(x, 50) + harm * (0.35 * sin(x, 50 / 3) + 0.18 * sin(x, 10)))) / 1.2,
        1,
      );
    }
    case 'duck':
      // Ducking : l'enveloppe retombe à chaque kick puis remonte.
      return une((x) => (1 - v * Math.exp(-mod(x, 50) / 9)) * sec(x));
    case 'swell':
      // Réverbe inversée : le son enfle jusqu'à la coupure.
      return une((x) => mix(1, Math.pow(mod(x, 100) / 100, 2), v) * sec(x), 1.5);
    case 'lofi': {
      // Grain : onde quantifiée en marches, et des craquements.
      const niveaux = Math.max(2, Math.round(mix(24, 3, v)));
      return une((x) => {
        const u = Math.round(mod(x, BOUCLE));
        if (v > 0.15 && CRAQUES.includes(u)) return (u % 2 ? 0.95 : -0.95) * v;
        return Math.round(sec(x) * niveaux) / niveaux;
      }, 1);
    }
    case 'layers':
      // Voix doublées : des couches qui s'écartent avec le knob.
      return [0, 1, 2].map((k) => ({
        d: trace(
          (x) => sec(x - k * 2.2 * v) * (1 + 0.15 * k * v * sin(x, BOUCLE, k)),
          x0,
          x1,
          MID + (k - 1) * 8 * v,
        ),
        opacite: k ? [0.6, 0.38][k - 1] * Math.min(1, v * 1.6) : 1,
        epaisseur: k ? 1.8 : 2.6,
      }));
    case 'pan':
      // Panoramique : le son passe de gauche (en haut) à droite (en bas).
      return [
        {
          d: trace((x) => (0.5 + 0.5 * v * sin(x, BOUCLE)) * sec(x) * 1.2, x0, x1, MID - 46, 42),
          opacite: 1,
          epaisseur: 2.4,
        },
        {
          d: trace((x) => (0.5 - 0.5 * v * sin(x, BOUCLE)) * sec(x) * 1.2, x0, x1, MID + 46, 42),
          opacite: 0.75,
          epaisseur: 2.4,
        },
      ];
    case 'zap':
      // Lasers : des chirps qui montent et s'éteignent.
      return une((x) => {
        const u = mod(x, 50);
        return mix(sec(x), Math.exp(-u / 16) * Math.sin(TAU * (u * 0.02 + u * u * 0.0012)) * 0.95, v);
      }, 1);
    case 'pluck':
      // Basse pincée : attaque franche, extinction rapide.
      return une((x) => mix(sec(x), 0.95 * Math.exp(-mod(x, 50) / 15) * sin(x, 25), v));
    case 'tail':
      // Réverbe : chaque son laisse une longue queue, doublée d'un reflet.
      return [0, 1].map((k) => ({
        d: trace(
          (x) => {
            const u = mod(x - k * 6, 100);
            const env = u < 18 ? 0.9 : 0.62 * Math.exp(-(u - 18) / 40);
            return mix(sec(x), env * sin(x, 12.5, k * 1.3), v);
          },
          x0,
          x1,
          MID,
          AMP,
          1.25,
        ),
        opacite: k ? 0.4 * v : 1,
        epaisseur: k ? 1.6 : 2.2,
      }));
    case 'chop':
      // Hacheur : des tranches coupées net, au pas du séquenceur.
      return une((x) => (1 - v * (1 - GATE[Math.floor(mod(x, BOUCLE) / 12.5)])) * sec(x), 1);
    default:
      return une((x) => sec(x) * (1 - 0.4 * v + 0.4 * v * sin(x, BOUCLE)));
  }
}

/** Notes MIDI d'entrée (instruments) : quatre notes par boucle. */
const NOTES = [
  { x: 8, w: 30, y: -30 },
  { x: 58, w: 18, y: 10 },
  { x: 96, w: 40, y: -10 },
  { x: 150, w: 22, y: 30 },
];

export default function SignalFlow({
  slug,
  instrument,
  accent,
  accent2,
  className = '',
  store,
  initial = 0.75,
}: {
  slug: string;
  instrument: boolean;
  accent: string;
  accent2: string;
  className?: string;
  /** Valeur du knob : la sortie suit le knob en temps réel. */
  store?: KnobStore;
  initial?: number;
}) {
  const id = useId().replace(/:/g, '');
  const forme = FORME[slug] ?? 'generic';
  // Tracés étendus d'une boucle à gauche : le défilement d'une boucle vers la
  // droite retombe exactement sur le dessin de départ.
  const lignes = sortie(forme, initial);
  const groupes = useRef<(SVGGElement | null)[]>([]);

  // Le knob bouge : les tracés sont recalculés au plus une fois par image,
  // directement dans le DOM (aucun rendu React).
  useEffect(() => {
    if (!store) return;
    let raf = 0;
    const dessine = () => {
      raf = 0;
      sortie(forme, store.get()).forEach((l, k) => {
        const g = groupes.current[k];
        if (!g) return;
        g.setAttribute('opacity', String(l.opacite));
        g.querySelectorAll('path').forEach((p) => p.setAttribute('d', l.d));
      });
    };
    const stop = store.subscribe(() => {
      if (!raf) raf = requestAnimationFrame(dessine);
    });
    dessine();
    return () => {
      stop();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [store, forme]);
  const notes: { x: number; w: number; y: number }[] = [];
  for (let base = -BOUCLE; base < DEMI; base += BOUCLE) {
    for (const n of NOTES) notes.push({ ...n, x: base + n.x });
  }

  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className}>
      <defs>
        <linearGradient id={`${id}-out`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={accent} />
          <stop offset="1" stopColor={accent2} />
        </linearGradient>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.1" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.9" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-mask`}>
          <rect width={W} height={H} fill={`url(#${id}-fade)`} />
        </mask>
        <clipPath id={`${id}-in`}>
          <rect width={DEMI} height={H} />
        </clipPath>
        <clipPath id={`${id}-outc`}>
          <rect x={DEMI} width={DEMI} height={H} />
        </clipPath>
        <filter id={`${id}-glow`} x="-10%" y="-50%" width="120%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      <g mask={`url(#${id}-mask)`}>
        {/* Ligne de base */}
        <line
          x1="0"
          y1={MID}
          x2={W}
          y2={MID}
          stroke="rgba(245,232,207,0.08)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />

        {/* Entrée */}
        <g clipPath={`url(#${id}-in)`}>
          <g className="gk-flow">
            {instrument ? (
              notes.map((n, k) => (
                <rect
                  key={k}
                  x={n.x}
                  y={MID + n.y - 6}
                  width={n.w}
                  height={12}
                  rx={4}
                  fill="rgba(245,232,207,0.45)"
                />
              ))
            ) : (
              <path
                d={trace(entree, -BOUCLE, DEMI)}
                fill="none"
                stroke="rgba(245,232,207,0.5)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </g>
        </g>

        {/* Sortie transformée, avec un halo */}
        <g clipPath={`url(#${id}-outc)`}>
          <g className="gk-flow">
            {lignes.map((l, k) => (
              <g
                key={k}
                opacity={l.opacite}
                ref={(el) => {
                  groupes.current[k] = el;
                }}
              >
                <path
                  d={l.d}
                  fill="none"
                  stroke={`url(#${id}-out)`}
                  strokeWidth={l.epaisseur * 2.4}
                  opacity="0.35"
                  filter={`url(#${id}-glow)`}
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={l.d}
                  fill="none"
                  stroke={`url(#${id}-out)`}
                  strokeWidth={l.epaisseur}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
          </g>
        </g>
      </g>
    </svg>
  );
}
