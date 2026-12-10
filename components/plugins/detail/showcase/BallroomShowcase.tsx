'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Ballroom : la salle vue de dessus, et ce que fait la réverbe dans le temps.
 *
 * En haut, la salle choisie : sa taille suit la longueur moyenne de ses
 * lignes de retard, et ses premières réflexions (nombre de « taps »,
 * régularité, décroissance) sont celles du mode, relevées dans
 * gk-release/plugins/ballroom/Source/Modes.h. Plate n'a pas de premières
 * réflexions (une plaque qui vibre) ; Gate s'arrête net.
 *
 * En bas, la frise : les blocs de musique (le son sec) et la queue de
 * réverbe. Avec CLEAR, la queue s'efface là où la musique joue et fleurit
 * dans les silences. SPACE va du sec (0 %) au mouillé (100 %, la réverbe
 * seule, au niveau du son d'origine).
 */

type Mode = {
  nom: string;
  /** Longueur moyenne des 8 lignes (échantillons à 48 kHz, Modes.h). */
  lignes: number;
  taps: number;
  forme: number;
  alea: number;
  /** Durée de queue montrée (s), pour l'ordre de grandeur entre les salles. */
  queue: number;
};

const MODES: Mode[] = [
  { nom: 'Studio', lignes: 877, taps: 18, forme: 0.6, alea: 0.6, queue: 0.55 },
  { nom: 'Club', lignes: 1572, taps: 12, forme: 1.0, alea: 0.7, queue: 0.9 },
  { nom: 'Ballroom', lignes: 2529, taps: 8, forme: 1.4, alea: 0.9, queue: 1.5 },
  { nom: 'Plate', lignes: 635, taps: 0, forme: 1.0, alea: 0, queue: 1.1 },
  { nom: 'Mirror', lignes: 1153, taps: 16, forme: 0.4, alea: 0.05, queue: 1.0 },
  { nom: 'Space', lignes: 3624, taps: 10, forme: 1.8, alea: 1.0, queue: 3.2 },
  { nom: 'Gate', lignes: 707, taps: 24, forme: 0, alea: 1.0, queue: 0.28 },
];

const TXT = {
  fr: {
    salles: 'Salle',
    space: 'SPACE de Ballroom',
    sec: 'Sec',
    mouille: 'Mouillé',
    musique: 'Ta musique',
    reverbe: 'La réverbe',
    plaque: 'Plaque : pas de premières réflexions',
    clearOn: 'La queue se retire sous la musique',
    clearOff: 'La queue recouvre la musique',
    hint: 'Change de salle · allume ou coupe CLEAR · règle SPACE',
  },
  en: {
    salles: 'Room',
    space: 'Ballroom SPACE',
    sec: 'Dry',
    mouille: 'Wet',
    musique: 'Your music',
    reverbe: 'The reverb',
    plaque: 'Plate: no early reflections',
    clearOn: 'The tail steps back under the music',
    clearOff: 'The tail covers the music',
    hint: 'Switch rooms · toggle CLEAR · set SPACE',
  },
};

/* ── Salle ─────────────────────────────────────────────────────── */
const RW = 400;
const RH = 260;
const MAX_LIGNES = 3624;

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rayon = { d: string; gain: number; retard: number };

function salle(m: Mode, index: number) {
  const s = Math.sqrt(m.lignes / MAX_LIGNES);
  const w = 150 + 230 * s;
  const h = w * 0.6;
  const x0 = (RW - w) / 2;
  const y0 = (RH - h) / 2;
  const src = { x: x0 + w * 0.24, y: y0 + h * 0.62 };
  const ecoute = { x: x0 + w * 0.74, y: y0 + h * 0.4 };
  const alea = mulberry(index * 977 + 13);
  const tour = 2 * (w + h);
  const point = (p: number) => {
    let l = (((p % 1) + 1) % 1) * tour;
    if (l < w) return { x: x0 + l, y: y0 };
    l -= w;
    if (l < h) return { x: x0 + w, y: y0 + l };
    l -= h;
    if (l < w) return { x: x0 + w - l, y: y0 + h };
    l -= w;
    return { x: x0, y: y0 + h - l };
  };
  const n = Math.min(m.taps, 20);
  const rayons: Rayon[] = [];
  let retardMax = 0;
  for (let k = 0; k < n; k++) {
    const p = (k + 0.5) / n + (alea() - 0.5) * m.alea * (1 / n) * 1.6;
    const q = point(p);
    const long = Math.hypot(q.x - src.x, q.y - src.y) + Math.hypot(ecoute.x - q.x, ecoute.y - q.y);
    retardMax = Math.max(retardMax, long);
    rayons.push({
      d: `M${src.x.toFixed(1)} ${src.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}L${ecoute.x.toFixed(1)} ${ecoute.y.toFixed(1)}`,
      gain: Math.pow(1 - k / Math.max(1, n), m.forme),
      retard: long,
    });
  }
  // Les plus courts arrivent les premiers ; le gain suit l'ordre d'arrivée.
  rayons.sort((a, b) => a.retard - b.retard);
  rayons.forEach((r, k) => {
    r.gain = Math.pow(1 - k / Math.max(1, n), m.forme) * 0.9 + 0.1;
    r.retard = (r.retard / Math.max(1, retardMax)) * 0.22 * (0.6 + s);
  });
  return { x0, y0, w, h, src, ecoute, rayons };
}

/* ── Frise ─────────────────────────────────────────────────────── */
const BPM = 124;
const TEMPS = 8; // deux mesures
const BOUCLE = (TEMPS * 60) / BPM;
const FW = 1000;
const FH = 150;
/** Les notes de la frise, en temps : un passage joué, puis un silence. */
const NOTES = [
  { a: 0, l: 0.5 },
  { a: 1, l: 0.5 },
  { a: 1.75, l: 0.25 },
  { a: 2.5, l: 1.25 },
  { a: 6, l: 0.5 },
  { a: 7, l: 0.25 },
];
const sec = (b: number) => (b * 60) / BPM;

function joue(t: number) {
  const b = (t * BPM) / 60;
  return NOTES.some((n) => b >= n.a && b < n.a + n.l);
}

/** Énergie de la queue à l'instant t (deux tours de boucle pour la reprise). */
function queue(t: number, m: Mode) {
  let e = 0;
  for (const tour of [-BOUCLE, 0]) {
    for (const n of NOTES) {
      const a = sec(n.a) + tour;
      const fin = a + sec(n.l);
      if (t < a) continue;
      if (m.nom === 'Gate') {
        e += t - a < m.queue + sec(n.l) ? 0.85 : 0;
        continue;
      }
      const monte = Math.min(1, (t - a) / 0.05);
      e += t < fin ? 0.7 * monte : 0.7 * Math.exp(-(t - fin) / (m.queue / 3));
    }
  }
  return Math.min(1, e);
}

export default function BallroomShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2 } = plugin.colors;
  const [mode, setMode] = useState(2);
  const [clear, setClear] = useState(true);
  const [space, setSpace] = useState(0.55);
  const m = MODES[mode];
  const geo = useMemo(() => salle(m, mode), [m, mode]);
  const geoRef = useRef(geo);
  geoRef.current = geo;

  const zone = useRef<HTMLDivElement>(null);
  const inView = useInView(zone, { amount: 0.25 });
  const rayons = useRef<(SVGPathElement | null)[]>([]);
  const onde = useRef<SVGCircleElement>(null);
  const plaque = useRef<SVGGElement>(null);
  const tete = useRef<SVGLineElement>(null);
  const id = 'gk-br-show';

  /* La frise : son sec en blocs, réverbe en aire, calculés une fois par réglage. */
  const frise = useMemo(() => {
    const secHaut = Math.min(1, 2 * (1 - space));
    const mouilleHaut = Math.min(1, 2 * space);
    let d = '';
    let lisse = 0;
    const pas = 4;
    for (let x = 0; x <= FW; x += pas) {
      const t = (x / FW) * BOUCLE;
      // CLEAR : la queue se retire là où la musique joue (avec une petite inertie).
      const cible = clear && joue(t) ? 0.22 : 1;
      lisse = x === 0 ? cible : lisse + (cible - lisse) * 0.35;
      const e = queue(t, m) * (clear ? lisse : 1) * mouilleHaut;
      d += `${d ? 'L' : 'M'}${x} ${(FH - e * (FH - 14)).toFixed(1)}`;
    }
    const blocs = NOTES.map((n) => ({
      x: (n.a / TEMPS) * FW,
      w: (n.l / TEMPS) * FW,
      h: secHaut * (FH * 0.62),
    }));
    return { aire: `${d}L${FW} ${FH}L0 ${FH}Z`, ligne: d, blocs };
  }, [m, clear, space]);

  /** Une image : tête de lecture, éclats des réflexions après chaque note. */
  const dessiner = (t: number) => {
    const g = geoRef.current;
    const b = (t * BPM) / 60;
    let age = 99;
    for (const n of NOTES) if (b >= n.a) age = Math.min(age, t - sec(n.a));
    if (age === 99) age = t + BOUCLE - sec(NOTES[NOTES.length - 1].a);
    tete.current?.setAttribute('x1', ((t / BOUCLE) * FW).toFixed(1));
    tete.current?.setAttribute('x2', ((t / BOUCLE) * FW).toFixed(1));
    const fin = MODES[modeRef.current].nom === 'Gate' ? 0.3 : 99;
    g.rayons.forEach((r, k) => {
      const el = rayons.current[k];
      if (!el) return;
      const dt = age - r.retard;
      const o = dt < 0 || age > fin ? 0.06 : 0.06 + r.gain * 0.9 * Math.exp(-dt / 0.35);
      el.setAttribute('stroke-opacity', o.toFixed(3));
    });
    const c = onde.current;
    if (c) {
      const rr = 4 + age * 260;
      c.setAttribute('r', rr.toFixed(1));
      c.setAttribute('stroke-opacity', Math.max(0, 0.6 - age * 1.1).toFixed(3));
    }
    const p = plaque.current;
    if (p) p.setAttribute('opacity', (0.25 + 0.75 * Math.exp(-age / 0.5)).toFixed(3));
  };
  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    if (calm || !inView || !visible) {
      dessiner(sec(2.6));
      return;
    }
    let raf = 0;
    const debut = performance.now();
    const tick = (now: number) => {
      dessiner(((now - debut) / 1000) % BOUCLE);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible, mode]);

  const mascotteOk = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');
  const plate = m.taps === 0;
  const espace = m.nom === 'Space';
  const pc = (v: number, sur: number) => `${((v / sur) * 100).toFixed(2)}%`;

  return (
    <div
      ref={zone}
      className="overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
    >
      {/* Choix de la salle */}
      <div className="flex flex-wrap items-center gap-2 border-b border-cream/10 px-5 py-3">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/40">{tx.salles}</span>
        {MODES.map((x, i) => (
          <button
            key={x.nom}
            type="button"
            aria-pressed={mode === i}
            onClick={() => setMode(i)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === i ? 'text-night' : 'border-cream/15 text-cream/70 hover:text-cream'
            }`}
            style={mode === i ? { background: `linear-gradient(90deg, ${accent}, ${accent2})`, borderColor: 'transparent' } : undefined}
          >
            {x.nom}
          </button>
        ))}
      </div>

      {/* La salle vue de dessus */}
      <div className="relative mx-auto aspect-[400/260] max-h-[17rem] w-full">
        <svg aria-hidden viewBox={`0 0 ${RW} ${RH}`} className="absolute inset-0 h-full w-full">
          <defs>
            <radialGradient id={`${id}-sol`} cx="0.5" cy="0.5" r="0.7">
              <stop offset="0" stopColor={accent} stopOpacity="0.14" />
              <stop offset="1" stopColor={accent} stopOpacity="0" />
            </radialGradient>
          </defs>
          {plate ? (
            <g ref={plaque}>
              <rect x={RW / 2 - 120} y={RH / 2 - 60} width="240" height="120" rx="6" fill="rgba(245,232,207,0.06)" stroke={accent2} strokeOpacity="0.7" />
              {Array.from({ length: 9 }, (_, k) => (
                <path
                  key={k}
                  d={`M${RW / 2 - 110} ${RH / 2 - 48 + k * 12} q 27.5 ${k % 2 ? 7 : -7} 55 0 t 55 0 t 55 0 t 55 0`}
                  fill="none"
                  stroke={accent}
                  strokeOpacity="0.5"
                />
              ))}
            </g>
          ) : (
            <>
              <rect
                x={geo.x0}
                y={geo.y0}
                width={geo.w}
                height={geo.h}
                rx="10"
                fill={`url(#${id}-sol)`}
                stroke={m.nom === 'Mirror' ? accent2 : 'rgba(245,232,207,0.35)'}
                strokeWidth={m.nom === 'Mirror' ? 3 : 1.5}
                strokeDasharray={espace ? '3 7' : m.nom === 'Mirror' ? '14 4' : undefined}
                style={{ transition: 'all 0.5s cubic-bezier(.34,1.3,.5,1)' }}
              />
              {geo.rayons.map((r, k) => (
                <path
                  key={`${mode}-${k}`}
                  ref={(el) => {
                    rayons.current[k] = el;
                  }}
                  d={r.d}
                  fill="none"
                  stroke={k % 2 ? accent : accent2}
                  strokeWidth="1.3"
                  strokeOpacity="0.06"
                  strokeLinejoin="round"
                />
              ))}
            </>
          )}
          <circle ref={onde} cx={geo.src.x} cy={geo.src.y} r="4" fill="none" stroke="#F5E8CF" strokeOpacity="0" />
          {!plate && (
            <>
              <circle cx={geo.src.x} cy={geo.src.y} r="6" fill="#F5E8CF" />
              <text x={geo.src.x} y={geo.src.y + 20} textAnchor="middle" fontSize="10" fill="rgba(245,232,207,0.55)">
                ♪
              </text>
            </>
          )}
        </svg>
        {/* Mira écoute : la mascotte à la place de l'auditeur */}
        {!plate && (
          <div
            className="pointer-events-none absolute w-[12%] -translate-x-1/2 -translate-y-1/2"
            style={{ left: pc(geo.ecoute.x, RW), top: pc(geo.ecoute.y, RH), transition: 'left .5s, top .5s' }}
          >
            {mascotteOk ? (
              <div className={calm ? '' : 'gk-float'}>
                <Image src={pluginImage(plugin.slug, 'mascot.webp')} alt="" width={mW} height={mH} sizes="64px" className="h-auto w-full" />
              </div>
            ) : (
              <span className="block h-3 w-3 rounded-full bg-cream" />
            )}
          </div>
        )}
        {plate && <p className="absolute inset-x-0 bottom-2 text-center text-[11px] text-cream/45">{tx.plaque}</p>}
      </div>

      {/* La frise : musique et queue */}
      <div className="border-t border-cream/10 px-5 pt-4">
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
          <span className="flex items-center gap-1.5 text-cream/70">
            <span className="h-2.5 w-2.5 rounded-sm bg-cream/70" /> {tx.musique}
          </span>
          <span className="flex items-center gap-1.5" style={{ color: accent }}>
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: accent }} /> {tx.reverbe}
          </span>
          <span className="ml-auto normal-case tracking-normal text-cream/45">{clear ? tx.clearOn : tx.clearOff}</span>
        </div>
        <svg aria-hidden viewBox={`0 0 ${FW} ${FH}`} preserveAspectRatio="none" className="h-28 w-full sm:h-32">
          <defs>
            <linearGradient id={`${id}-q`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={accent2} stopOpacity="0.85" />
              <stop offset="1" stopColor={accent} stopOpacity="0.15" />
            </linearGradient>
          </defs>
          <rect width={FW} height={FH} rx="10" fill="rgba(245,232,207,0.03)" />
          <path d={frise.aire} fill={`url(#${id}-q)`} />
          <path d={frise.ligne} fill="none" stroke={accent2} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          {frise.blocs.map((b, k) => (
            <rect key={k} x={b.x} y={FH - b.h} width={b.w} height={b.h} rx="4" fill="#F5E8CF" fillOpacity="0.75" />
          ))}
          <line ref={tete} y1="0" y2={FH} stroke="#F5E8CF" strokeOpacity="0.8" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      {/* CLEAR et SPACE */}
      <div className="flex flex-col gap-4 px-5 pb-4 pt-4 sm:flex-row sm:items-center">
        <button
          type="button"
          aria-pressed={clear}
          onClick={() => setClear((c) => !c)}
          className="self-start rounded-xl border-2 px-4 py-2 font-display text-sm font-bold tracking-[0.18em]"
          style={
            clear
              ? { background: `linear-gradient(135deg, ${accent}, ${accent2})`, borderColor: 'transparent', color: '#120810' }
              : { borderColor: 'rgba(245,232,207,0.25)', color: 'rgba(245,232,207,0.8)' }
          }
        >
          CLEAR
        </button>
        <label className="block flex-1">
          <span className="mb-1 flex justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/50">
            <span>{tx.sec}</span>
            <span className="text-cream">SPACE {Math.round(space * 100)}&nbsp;%</span>
            <span>{tx.mouille}</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(space * 100)}
            aria-label={tx.space}
            onChange={(e) => setSpace(Number(e.target.value) / 100)}
            className="w-full touch-pan-y"
            style={{ accentColor: accent }}
          />
        </label>
      </div>
      <p className="border-t border-cream/10 px-5 py-3 text-xs text-cream/45">{tx.hint}</p>
    </div>
  );
}
