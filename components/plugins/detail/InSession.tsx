'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { Play } from 'lucide-react';
import { hasImage, imageSize, pluginImage, type Plugin } from '@/lib/plugins';
import { useCalm, usePageVisible } from './hooks';
import { KNOBS, angleFor, arcPath, valueLabel } from './knobs';
import { FORME, sortie } from './SignalFlow';
import { fill, type DetailText } from './text';

/**
 * « Dans ta session » : une session de DAW stylisée (dessin maison, aucun
 * logiciel réel imité). Trois pistes ; la dernière porte le plugin en insert
 * et une ligne d'automation de son knob. La tête de lecture avance en
 * boucle : le knob et la mascotte suivent l'automation, et le clip est
 * dessiné transformé selon la valeur du knob à chaque endroit.
 * On tire les points d'automation (souris, doigt, flèches) et on clique sur
 * les pistes pour déplacer la tête de lecture.
 * Version calme : la tête ne bouge pas seule, tout reste manipulable.
 */

/** Durée d'un passage de la boucle (8 mesures). */
const BOUCLE_S = 10;
const MESURES = 8;
/** Repère du dessin des clips (le même que SignalFlow : 1200 x 240). */
const CW = 1200;
const CH = 240;
const SEGMENTS = 72;

/**
 * Ce que montre la session pour chaque plugin :
 *  - `piste` : nom de la piste qui porte le plugin ;
 *  - `param` : nom du paramètre du knob tel que le DAW l'affiche
 *    (cfg.amountParamName dans le code des plugins, « Amount » par défaut) ;
 *  - `points` : automation de départ (7 points sur 8 mesures), qui raconte
 *    l'usage du plugin (montée, drop, sidechain tenu…) ;
 *  - `cx` : largeur d'onde du clip, choisie pour que les motifs périodiques
 *    tombent sur la grille (800 : une période de 50 = une blanche) ;
 *  - `midi` : la piste reçoit des notes (instrument) ;
 *  - `kicks` : « blanche » quand le kick doit tomber sur les creux du clip.
 */
type Profil = {
  piste: string;
  param: string;
  points: number[];
  cx?: number;
  midi?: boolean;
  kicks?: 'noire' | 'blanche';
  /** Nom de la piste voisine (« Bass » par défaut). */
  voisine?: string;
};

const MONTEE = [0.08, 0.2, 0.42, 0.68, 0.95, 0.22, 0.08];

const PROFILS: Record<string, Profil> = {
  'french-filter': { piste: 'Disco loop', param: 'Amount', points: [0.5, 0.24, 0.08, 0.3, 0.72, 0.94, 0.5] },
  'boogie-trio': { piste: 'Strings', param: 'Amount', points: [0.2, 0.35, 0.55, 0.75, 0.9, 0.9, 0.35] },
  backwash: { piste: 'Vox', param: 'Amount', points: [0.05, 0.1, 0.25, 0.55, 0.9, 1, 0.1], cx: 800 },
  'pew-pew': { piste: 'Pew Pew', param: 'Amount', points: [0.25, 0.45, 0.7, 0.9, 1, 0.55, 0.3], cx: 800, midi: true },
  'sing-it-back': { piste: 'Vox', param: 'Crowd', points: [0.1, 0.2, 0.5, 0.8, 1, 0.9, 0.3] },
  'kick-lock': { piste: 'Bass', param: 'Mix', points: [0.35, 0.7, 0.95, 0.95, 0.95, 0.95, 0.6], cx: 800, kicks: 'blanche', voisine: 'Keys' },
  slapper: { piste: 'Slapper', param: 'Funk', points: [0.3, 0.5, 0.75, 0.95, 0.6, 0.85, 0.4], cx: 800, midi: true, voisine: 'Keys' },
  crackle: { piste: 'Keys', param: 'Grain', points: [0.1, 0.3, 0.6, 0.85, 0.5, 0.2, 0.1] },
  'head-spin': { piste: 'Synth', param: 'Mix', points: [0.15, 0.4, 0.7, 0.95, 0.95, 0.5, 0.2] },
  ballroom: { piste: 'Vox', param: 'Space', points: [0.1, 0.25, 0.5, 0.8, 0.95, 0.4, 0.15], cx: 800 },
  'daft-chunk': { piste: 'Sample', param: 'Chop', points: [0, 0.3, 0.6, 1, 1, 0.5, 0.2], cx: 800 },
};

function profilDe(plugin: Plugin, bipolaire: boolean): Profil {
  return (
    PROFILS[plugin.slug] ?? {
      piste: plugin.type === 'instrument' ? plugin.name : 'Audio',
      param: 'Amount',
      points: bipolaire ? [0.5, 0.24, 0.08, 0.3, 0.72, 0.94, 0.5] : MONTEE,
      midi: plugin.type === 'instrument',
    }
  );
}

/** Notes MIDI d'un instrument : une par blanche, hauteurs (0 = grave) répétées. */
const HAUTEURS = [0.2, 0.55, 0.35, 0.8, 0.2, 0.65, 0.45, 0.9];

/** Valeur de l'automation à la position t (0..1), lissée entre les points. */
function valeurA(points: number[], t: number): number {
  const n = points.length - 1;
  const p = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(p);
  const u = (1 - Math.cos(Math.PI * (p - i))) / 2;
  return points[i] + (points[i + 1] - points[i]) * u;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Clip gris d'une piste voisine (basse) : une onde simple, régulière. */
function ondeBasse(): string {
  let d = '';
  for (let x = 0; x <= CW; x += 3) {
    const env = 0.35 + 0.65 * Math.exp(-((x % 75) / 30));
    const y = CH / 2 - Math.sin((x / 18.75) * Math.PI) * env * 80;
    d += `${d ? 'L' : 'M'}${x} ${r1(y)}`;
  }
  return d;
}

export default function InSession({ plugin, dx }: { plugin: Plugin; dx: DetailText }) {
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2, background } = plugin.colors;
  const spec = KNOBS[plugin.slug];
  const bipolaire = Boolean(spec?.bipolar);
  const forme = FORME[plugin.slug] ?? 'generic';
  const profil = profilDe(plugin, bipolaire);
  const CX = profil.cx ?? 600;
  const piste = profil.piste;
  const icone = hasImage(plugin.slug, 'icon-512.webp');
  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  const [points, setPoints] = useState(() => profil.points);
  const pointsRef = useRef(points);
  pointsRef.current = points;

  const scene = useRef<HTMLDivElement>(null);
  const inView = useInView(scene, { amount: 0.25 });
  const tete = useRef<HTMLDivElement>(null);
  const arc = useRef<SVGPathElement>(null);
  const aiguille = useRef<SVGGElement>(null);
  const lecture = useRef<HTMLSpanElement>(null);
  const mascotteRef = useRef<HTMLDivElement>(null);
  const position = useRef(0.62);
  const id = `gk-sess-${plugin.slug}`;

  /** Place la tête de lecture en t et met à jour le knob, la lecture, la mascotte. */
  const placer = (t: number) => {
    position.current = t;
    const v = valeurA(pointsRef.current, t);
    if (tete.current) tete.current.style.left = `${(t * 100).toFixed(3)}%`;
    arc.current?.setAttribute('d', arcPath(60, 60, 44, bipolaire ? 0.5 : 0, v));
    aiguille.current?.setAttribute('transform', `rotate(${angleFor(v).toFixed(2)} 60 60)`);
    if (lecture.current) lecture.current.textContent = valueLabel(v, bipolaire, dx.centre);
    const m = mascotteRef.current;
    if (m) {
      const f = bipolaire ? Math.abs(v * 2 - 1) : v;
      m.style.transform = `scale(${(0.88 + 0.24 * f).toFixed(3)}) rotate(${((v - 0.5) * 12).toFixed(2)}deg)`;
    }
  };

  // Les points changent : le knob se recale tout de suite.
  useEffect(() => {
    placer(position.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points]);

  // Lecture en boucle, seulement quand la scène est visible.
  const enPause = useRef(false);
  useEffect(() => {
    if (calm || !inView || !visible) return;
    let raf = 0;
    let avant = performance.now();
    const tick = (now: number) => {
      const dt = (now - avant) / 1000;
      avant = now;
      if (!enPause.current) placer((position.current + dt / BOUCLE_S) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  /* ── Clip transformé : le knob prend sa valeur à chaque endroit ─── */
  const clip = useMemo(() => {
    const pas = CX / SEGMENTS;
    const morceaux: { d: string; opacite: number; epaisseur: number }[][] = [];
    for (let i = 0; i < SEGMENTS; i++) {
      const x0 = i * pas;
      const v = valeurA(points, (x0 + pas / 2) / CX);
      morceaux.push(sortie(forme, v, x0, x0 + pas + 2));
    }
    // Regroupe par ligne : un seul chemin par ligne (moins d'éléments SVG).
    const nb = morceaux[0]?.length ?? 0;
    return Array.from({ length: nb }, (_, k) => ({
      d: morceaux.map((m) => m[k].d).join(''),
      opacite: Math.max(...morceaux.map((m) => m[k].opacite)),
      epaisseur: morceaux[0][k].epaisseur,
    }));
  }, [points, forme, CX]);

  const courbe = useMemo(() => {
    let d = '';
    for (let i = 0; i <= 200; i++) {
      const t = i / 200;
      d += `${d ? 'L' : 'M'}${r1(t * 1000)} ${r1(100 - valeurA(points, t) * 100)}`;
    }
    return d;
  }, [points]);

  const basse = useMemo(ondeBasse, []);

  /* ── Tête de lecture : clic ou glisser sur les pistes ─────────────── */
  const zonePistes = useRef<HTMLDivElement>(null);
  const tAuPointeur = (clientX: number) => {
    const r = zonePistes.current?.getBoundingClientRect();
    if (!r || r.width === 0) return position.current;
    return Math.min(0.9999, Math.max(0, (clientX - r.left) / r.width));
  };
  const scrubDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    enPause.current = true;
    placer(tAuPointeur(e.clientX));
  };
  const scrubMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (enPause.current && e.currentTarget.hasPointerCapture(e.pointerId)) placer(tAuPointeur(e.clientX));
  };
  const scrubUp = () => {
    enPause.current = false;
  };

  /* ── Points d'automation ──────────────────────────────────────────── */
  const ligneAuto = useRef<HTMLDivElement>(null);
  const tire = useRef<number | null>(null);
  const changer = (i: number, v: number) =>
    setPoints((p) => p.map((x, k) => (k === i ? Math.min(1, Math.max(0, v)) : x)));
  const valeurAuPointeur = (clientY: number) => {
    const r = ligneAuto.current?.getBoundingClientRect();
    if (!r || r.height === 0) return 0.5;
    return 1 - (clientY - r.top) / r.height;
  };
  const pointDown = (i: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    tire.current = i;
  };
  const pointMove = (i: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (tire.current === i) changer(i, valeurAuPointeur(e.clientY));
  };
  const pointUp = () => {
    tire.current = null;
  };
  const pointKey = (i: number) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const pas: Record<string, number> = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 };
    if (!(e.key in pas)) return;
    e.preventDefault();
    changer(i, points[i] + pas[e.key]);
  };

  const nomParam = profil.param;

  return (
    <div ref={scene} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
      {/* ── La session ─────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        {/* Barre de transport */}
        <div className="flex items-center gap-3 border-b border-cream/10 bg-cream/[0.03] px-4 py-2.5">
          <span
            aria-hidden
            className="flex h-7 w-7 items-center justify-center rounded-full"
            style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }}
          >
            <Play className="h-3.5 w-3.5 fill-night text-night" />
          </span>
          <span className="font-mono text-xs tabular-nums text-cream/55">124 BPM · 4/4</span>
          <span className="ml-auto hidden text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/35 sm:inline">
            {dx.sessionHint}
          </span>
        </div>

        <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] sm:grid-cols-[8.5rem_minmax(0,1fr)]">
          {/* En-têtes de pistes */}
          <div className="border-r border-cream/10 text-[11px] font-semibold text-cream/60 sm:text-xs">
            <div className="h-7 border-b border-cream/10" />
            <div className="flex h-14 items-center border-b border-cream/10 px-2.5 sm:px-3">Drums</div>
            <div className="flex h-14 items-center border-b border-cream/10 px-2.5 sm:px-3">{profil.voisine ?? 'Bass'}</div>
            <div
              className="flex h-24 flex-col justify-center gap-1.5 border-b border-cream/10 px-2.5 sm:px-3"
              style={{ background: `${accent}14` }}
            >
              <span className="truncate text-cream">{piste}</span>
              <span
                className="flex items-center gap-1.5 truncate rounded-md px-1.5 py-1 text-[10px] font-bold text-night sm:text-[11px]"
                style={{ background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
              >
                {icone && (
                  <Image
                    src={pluginImage(plugin.slug, 'icon-512.webp')}
                    alt=""
                    width={16}
                    height={16}
                    className="hidden h-4 w-4 flex-none rounded sm:block"
                  />
                )}
                <span className="truncate">{plugin.name}</span>
              </span>
            </div>
            <div className="flex h-20 items-center px-2.5 text-[10px] leading-tight text-cream/45 sm:px-3 sm:text-[11px]">
              {nomParam}
            </div>
          </div>

          {/* Pistes, clips et automation */}
          <div
            ref={zonePistes}
            className="relative cursor-text touch-pan-y select-none"
            onPointerDown={scrubDown}
            onPointerMove={scrubMove}
            onPointerUp={scrubUp}
            onPointerCancel={scrubUp}
          >
            {/* Règle des mesures */}
            <div className="relative flex h-7 border-b border-cream/10 font-mono text-[10px] text-cream/40">
              {Array.from({ length: MESURES }, (_, k) => (
                <span key={k} className="flex-1 border-l border-cream/10 pl-1 pt-1.5 first:border-l-0">
                  {k + 1}
                </span>
              ))}
            </div>

            {/* Drums : coups de kick et charleston */}
            <div className="h-14 border-b border-cream/10 p-1.5">
              <svg aria-hidden viewBox={`0 0 ${CW} 100`} preserveAspectRatio="none" className="h-full w-full">
                <rect width={CW} height="100" rx="6" fill="rgba(245,232,207,0.06)" />
                {Array.from({ length: MESURES * 8 }, (_, k) => {
                  const x = (k * CW) / (MESURES * 8);
                  const kick = k % (profil.kicks === 'blanche' ? 4 : 2) === 0;
                  const h = kick ? 78 : 30;
                  return (
                    <rect key={k} x={x + 4} y={(100 - h) / 2} width={kick ? 7 : 4} height={h} rx="2" fill={kick && profil.kicks === 'blanche' ? accent : 'rgba(245,232,207,0.32)'} />
                  );
                })}
              </svg>
            </div>

            {/* Bass */}
            <div className="h-14 border-b border-cream/10 p-1.5">
              <svg aria-hidden viewBox={`0 0 ${CW} ${CH}`} preserveAspectRatio="none" className="h-full w-full">
                <rect width={CW} height={CH} rx="14" fill="rgba(245,232,207,0.06)" />
                <path d={basse} fill="none" stroke="rgba(245,232,207,0.32)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>

            {/* Piste du plugin : le clip transformé */}
            <div className="h-24 border-b border-cream/10 p-1.5" style={{ background: `${accent}0d` }}>
              <svg aria-hidden viewBox={`0 0 ${CX} ${CH}`} preserveAspectRatio="none" className="h-full w-full">
                <defs>
                  <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor={accent} />
                    <stop offset="1" stopColor={accent2} />
                  </linearGradient>
                  <clipPath id={`${id}-c`}>
                    <rect width={CX} height={CH} rx="7" />
                  </clipPath>
                </defs>
                <rect width={CX} height={CH} rx="7" fill={background} stroke={`${accent}55`} strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <g clipPath={`url(#${id}-c)`}>
                  {profil.midi &&
                    Array.from({ length: Math.round(CX / 50) }, (_, k) => (
                      <rect
                        key={`n${k}`}
                        x={k * 50 + 2}
                        y={14 + (1 - HAUTEURS[k % HAUTEURS.length]) * 34}
                        width={k % 3 === 2 ? 34 : 20}
                        height={9}
                        rx={3}
                        fill="rgba(245,232,207,0.28)"
                      />
                    ))}
                  {clip.map((l, k) => (
                    <path
                      key={k}
                      d={l.d}
                      fill="none"
                      stroke={`url(#${id}-g)`}
                      strokeWidth={l.epaisseur * 0.8}
                      opacity={l.opacite}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </g>
              </svg>
            </div>

            {/* Automation du knob */}
            <div ref={ligneAuto} className="relative mx-1.5 my-2 h-16">
              <svg aria-hidden viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                <defs>
                  <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={accent} stopOpacity="0.35" />
                    <stop offset="1" stopColor={accent} stopOpacity="0" />
                  </linearGradient>
                </defs>
                {bipolaire && (
                  <line x1="0" y1="50" x2="1000" y2="50" stroke="rgba(245,232,207,0.15)" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
                )}
                <path d={`${courbe}L1000 100L0 100Z`} fill={`url(#${id}-a)`} />
                <path d={courbe} fill="none" stroke={accent} strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </svg>
              {points.map((v, i) => (
                <button
                  key={i}
                  type="button"
                  role="slider"
                  aria-label={fill(dx.sessionPoint, { n: i + 1 })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(v * 100)}
                  aria-valuetext={valueLabel(v, bipolaire, dx.centre)}
                  onPointerDown={pointDown(i)}
                  onPointerMove={pointMove(i)}
                  onPointerUp={pointUp}
                  onPointerCancel={pointUp}
                  onKeyDown={pointKey(i)}
                  className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 touch-none cursor-ns-resize rounded-full border-2 border-night outline-none transition-transform hover:scale-125 focus-visible:ring-2 focus-visible:ring-gold sm:h-5 sm:w-5"
                  style={{
                    left: `${((i / (points.length - 1)) * 100).toFixed(2)}%`,
                    top: `${((1 - v) * 100).toFixed(2)}%`,
                    background: accent2,
                    boxShadow: `0 0 12px ${accent}`,
                  }}
                />
              ))}
            </div>

            {/* Tête de lecture */}
            <div
              ref={tete}
              aria-hidden
              className="pointer-events-none absolute inset-y-0 w-px"
              style={{ left: '62%', background: 'rgba(245,232,207,0.85)', boxShadow: '0 0 10px rgba(245,232,207,0.6)' }}
            >
              <span className="absolute -left-[5px] top-0 h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-cream" />
            </div>
          </div>
        </div>
      </div>

      {/* ── Le plugin ouvert sur la piste ──────────────────────────── */}
      <div
        className="relative flex flex-row items-center gap-4 overflow-hidden rounded-[1.5rem] border p-5 lg:flex-col lg:justify-center"
        style={{ background: `linear-gradient(160deg, ${background}, #120810)`, borderColor: `${accent}55` }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-10 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full opacity-40 blur-3xl"
          style={{ background: accent }}
        />
        <div className="relative w-28 flex-none sm:w-36">
          <svg viewBox="0 0 120 120" aria-hidden className="h-auto w-full">
            <defs>
              <linearGradient id={`${id}-k`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0" stopColor={accent} />
                <stop offset="1" stopColor={accent2} />
              </linearGradient>
              <radialGradient id={`${id}-b`} cx="0.4" cy="0.35" r="0.7">
                <stop offset="0" stopColor="#3a2733" />
                <stop offset="1" stopColor="#140a11" />
              </radialGradient>
            </defs>
            <path d={arcPath(60, 60, 44, 0, 1)} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" strokeLinecap="round" />
            <path ref={arc} fill="none" stroke={`url(#${id}-k)`} strokeWidth="7" strokeLinecap="round" />
            <circle cx="60" cy="60" r="32" fill={`url(#${id}-b)`} stroke="rgba(255,255,255,0.08)" />
            <g ref={aiguille}>
              <line x1="60" y1="36" x2="60" y2="48" stroke="#F5E8CF" strokeWidth="4" strokeLinecap="round" />
            </g>
          </svg>
        </div>
        <div className="relative min-w-0 lg:text-center">
          <p className="font-display text-lg font-bold text-cream">{plugin.name}</p>
          <p className="text-xs text-cream/50">{nomParam}</p>
          <span ref={lecture} className="mt-2 block font-mono text-2xl font-bold tabular-nums" style={{ color: accent }}>
            {valueLabel(valeurA(points, 0.62), bipolaire, dx.centre)}
          </span>
        </div>
        {mascotte && (
          <div className="pointer-events-none relative ml-auto w-16 flex-none sm:w-20 lg:ml-0 lg:w-24">
            <div className={calm ? '' : 'gk-float'}>
              <div ref={mascotteRef} className="origin-bottom transition-transform duration-150 ease-out">
                <Image
                  src={pluginImage(plugin.slug, 'mascot.webp')}
                  alt=""
                  width={mW}
                  height={mH}
                  sizes="96px"
                  className="h-auto w-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
      <p className="text-xs text-cream/45 sm:hidden">{dx.sessionHint}</p>
    </div>
  );
}
