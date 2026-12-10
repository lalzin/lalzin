'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { Pause, Play, Sparkles } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Daft Chunk : le sample découpé, puis la boucle réinventée.
 * D'après le plugin (daft_chunk/Source) :
 *  - chaque tranche est étiquetée KICK, SNARE, HAT, VOICE, TONAL (Analysis.h)
 *    et se joue en MIDI à partir de Do1 ;
 *  - LOOP CREATOR écrit une boucle en doubles croches (16 pas par mesure),
 *    dans six styles ; CHOP va de ORDER (les tranches dans leur ordre) à
 *    WILD (Generator.h : échanges et répétitions sur les temps forts, puis
 *    stutters 1/32 – 1/64 et un peu de marche arrière, puis tranches tonales
 *    transposées dans la gamme, puis coupes rythmiques) ; le temps 1 garde
 *    son KICK, les temps 2 et 4 s'appuient sur des SNARE, la boucle finit
 *    sur une tranche qui la relance ;
 *  - ENCORE propose une variante proche (10 à 25 % des pas changent) ;
 *  - un pas se corrige à la main.
 * Ici le générateur est une version simplifiée de ces règles, pour l'image.
 */

type Type = 'KICK' | 'SNARE' | 'HAT' | 'VOICE' | 'TONAL';
type Pas = { slice: number; pitch: number; repeat: 1 | 2 | 4; reverse: boolean; cut: boolean };

const NB = 16;
const A = 48; // points par tranche
const TW = 60; // largeur d'une tranche (repère SVG)
const PAS_S = 0.125; // une double croche à 120 BPM

/** Le sample de démonstration : une mesure de boucle disco, en grille 1/16. */
const TYPES: Type[] = [
  'KICK', 'HAT', 'TONAL', 'HAT', 'SNARE', 'HAT', 'VOICE', 'TONAL',
  'KICK', 'HAT', 'TONAL', 'VOICE', 'SNARE', 'HAT', 'VOICE', 'TONAL',
];
const STYLES = ['Filter Touch', 'Disco Loop', 'Vocal Chop', 'Stutter House', 'Reverse Party', 'Pitch Party'];
const GAMME = [-5, -2, 3, 5, 7, 12];

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
function hasard(graine: number) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Les échantillons de chaque tranche (onde signée, -1..1). */
function tranches(): number[][] {
  const r = hasard(7);
  const bruit = () => r() * 2 - 1;
  return TYPES.map((type, k) =>
    Array.from({ length: A }, (_, i) => {
      const t = i / (A - 1);
      const basse = 0.12 * Math.sin(2 * Math.PI * (2 * t + k * 0.3));
      switch (type) {
        case 'KICK':
          return 0.95 * Math.exp(-t * 4.5) * Math.sin(2 * Math.PI * (3 * t + 4 * (1 - Math.exp(-t * 6))));
        case 'SNARE':
          return Math.exp(-t * 6) * (0.75 * bruit() + 0.2 * Math.sin(2 * Math.PI * 9 * t));
        case 'HAT':
          return Math.exp(-t * 12) * 0.5 * bruit() + basse * 0.6;
        case 'VOICE':
          return Math.pow(Math.sin(Math.PI * t), 0.6) * 0.72 * Math.sin(2 * Math.PI * 7 * t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 1.5 * t));
        default:
          return (0.9 - 0.3 * t) * 0.62 * ((Math.sin(2 * Math.PI * 5 * t) + 0.4 * Math.sin(2 * Math.PI * 10 * t)) / 1.4) + basse;
      }
    }),
  );
}

const ordre = (): Pas[] =>
  Array.from({ length: NB }, (_, i) => ({ slice: i, pitch: 0, repeat: 1, reverse: false, cut: false }));

/** Un pas, selon CHOP et le style (règles de Generator.h, simplifiées). */
function unPas(i: number, chop: number, style: number, r: () => number, avant: Pas[]): Pas {
  const p: Pas = { slice: i, pitch: 0, repeat: 1, reverse: false, cut: false };
  if (i === 0) return p; // le temps 1 garde son KICK
  let echange = chop < 0.08 ? 0 : chop * 0.85;
  if (style === 0) echange *= 0.7;
  if (style === 1) echange *= 0.6;
  if (r() < echange) {
    if (i === 4 || i === 12) p.slice = r() < 0.5 ? 4 : 12; // temps 2 et 4 : une SNARE
    else if (style === 2 && r() < 0.7) p.slice = [6, 11, 14][Math.floor(r() * 3)]; // VOCAL CHOP : des voix
    else p.slice = Math.floor(r() * NB);
  }
  if (chop >= 0.25 && i % 4 === 0 && i >= 4 && r() < 0.3) p.slice = avant[i - 4]?.slice ?? p.slice; // répétition sur temps fort
  if (chop >= 0.5) {
    const s = (chop - 0.4) * 0.5 * (style === 3 ? 2.5 : 1);
    if (r() < s) p.repeat = chop > 0.85 && r() < 0.45 ? 4 : 2;
    const rv = (chop - 0.45) * 0.3 * (style === 4 ? 3 : 1);
    if (r() < rv) p.reverse = true;
  }
  const tonale = TYPES[p.slice] === 'TONAL' || TYPES[p.slice] === 'VOICE';
  if (tonale && (chop >= 0.75 || (style === 5 && chop >= 0.4)) && r() < 0.5 * (style === 5 ? 1.6 : 1)) {
    p.pitch = GAMME[Math.floor(r() * GAMME.length)];
  }
  if (chop >= 0.9 && i % 4 !== 0 && r() < 0.18) p.cut = true;
  return p;
}

function genere(style: number, chop: number, graine: number): Pas[] {
  const r = hasard(graine * 7919 + style * 104729 + Math.round(chop * 100) * 31);
  const pas: Pas[] = [];
  for (let i = 0; i < NB; i++) pas.push(unPas(i, chop, style, r, pas));
  // La boucle finit sur une tranche qui la relance
  if (chop > 0.4) pas[NB - 1] = r() < 0.5 ? { ...pas[NB - 1], slice: NB - 1, cut: false } : { ...pas[NB - 1], repeat: 4, cut: false };
  return pas;
}

/** ENCORE : une variante proche, 10 à 25 % des pas changent. */
function encore(pas: Pas[], chop: number, style: number, graine: number): Pas[] {
  const r = hasard(graine * 131 + 17);
  const n = Math.max(2, Math.round(NB * (0.1 + 0.15 * r())));
  const out = pas.map((p) => ({ ...p }));
  const choix = new Set<number>();
  while (choix.size < n) choix.add(1 + Math.floor(r() * (NB - 1)));
  choix.forEach((i) => {
    out[i] = unPas(i, Math.max(chop, 0.3), style, r, out);
  });
  return out;
}

/** Ce que joue un pas (marche arrière, transposition, stutter, coupe). */
function rendu(t: number[], p: Pas): number[] {
  if (p.cut) return new Array(A).fill(0);
  const source = p.reverse ? [...t].reverse() : t;
  const vitesse = Math.pow(2, p.pitch / 12);
  const morceau = Math.floor(A / p.repeat);
  return Array.from({ length: A }, (_, i) => {
    const j = Math.floor((i % morceau) * vitesse);
    return j < A ? source[j] : 0;
  });
}

const tracer = (v: number[], x0: number, h = 50, amp = 42) =>
  v.map((y, i) => `${i ? 'L' : 'M'}${(x0 + (i / (A - 1)) * TW).toFixed(1)} ${(h - y * amp).toFixed(1)}`).join('');

const NOTES = {
  fr: ['Do', 'Do#', 'Ré', 'Ré#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'],
  en: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
};

const TXT = {
  fr: {
    sample: 'Le sample, découpé en 16 tranches (grille 1/16)',
    sequenceur: 'LOOP CREATOR : 16 pas',
    boucle: 'La boucle',
    style: 'Style',
    chop: 'Chop',
    encore: 'ENCORE',
    encoreNote: 'une variante proche',
    lire: 'Lancer la boucle',
    pause: 'Mettre en pause',
    pasLabel: 'Pas {n} : tranche {s} ({note}), cliquer pour changer',
    sweep: 'SWEEP : le filtre s’ouvre',
    autre: 'Une autre boucle',
    hint: 'Tourne CHOP, change de style, clique sur un pas pour le corriger.',
  },
  en: {
    sample: 'The sample, chopped into 16 slices (1/16 grid)',
    sequenceur: 'LOOP CREATOR: 16 steps',
    boucle: 'The loop',
    style: 'Style',
    chop: 'Chop',
    encore: 'ENCORE',
    encoreNote: 'a close variation',
    lire: 'Play the loop',
    pause: 'Pause',
    pasLabel: 'Step {n}: slice {s} ({note}), click to change',
    sweep: 'SWEEP: the filter opens',
    autre: 'Another loop',
    hint: 'Turn CHOP, switch styles, click a step to fix it.',
  },
};

export default function DaftChunkShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const notes = NOTES[lang] ?? NOTES.fr;
  const note = (k: number) => `${notes[k % 12]}${1 + Math.floor(k / 12)}`;
  const { accent, accent2 } = plugin.colors;
  const calm = useCalm();
  const visible = usePageVisible();
  const boite = useRef<HTMLDivElement>(null);
  const inView = useInView(boite, { amount: 0.2 });
  const id = `gk-dc-${plugin.slug}`;

  const couleur = (t: Type) =>
    t === 'KICK' ? accent : t === 'SNARE' ? accent2 : t === 'HAT' ? 'rgba(245,232,207,0.5)' : t === 'VOICE' ? '#F5E8CF' : accent;

  const donnees = useMemo(tranches, []);
  const [style, setStyle] = useState(1);
  const [chop, setChop] = useState(0.5);
  const [graine, setGraine] = useState(1);
  const [pas, setPas] = useState<Pas[]>(() => genere(1, 0.5, 1));
  const [lecture, setLecture] = useState<boolean | null>(null);
  const enLecture = lecture ?? !calm;

  // CHOP, le style ou la graine bougent : la boucle suit
  useEffect(() => {
    setPas(genere(style, chop, graine));
  }, [style, chop, graine]);

  const sortie = useMemo(() => pas.map((p) => rendu(donnees[p.slice], p)), [pas, donnees]);

  /* ── Lecture : la tête avance d'un pas toutes les doubles croches ─── */
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  const surbrillance = useRef<SVGRectElement>(null);
  const tete = useRef<SVGLineElement>(null);
  const pasRef = useRef(pas);
  pasRef.current = pas;
  const t = useRef(0);
  const courant = useRef(-1);

  const placer = (pos: number) => {
    const i = Math.floor(pos) % NB;
    tete.current?.setAttribute('x1', String(pos * TW));
    tete.current?.setAttribute('x2', String(pos * TW));
    if (i === courant.current) return;
    courant.current = i;
    boutons.current.forEach((b, k) => b?.toggleAttribute('data-on', k === i));
    const p = pasRef.current[i];
    const s = surbrillance.current;
    if (s) {
      s.setAttribute('x', String(p.slice * TW));
      s.setAttribute('opacity', p.cut ? '0' : '1');
    }
  };

  useEffect(() => {
    if (!enLecture || !inView || !visible) return;
    let raf = 0;
    let avant = performance.now();
    const tick = (now: number) => {
      t.current = (t.current + Math.min(0.05, (now - avant) / 1000)) % (NB * PAS_S);
      avant = now;
      placer(t.current / PAS_S);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enLecture, inView, visible]);

  // Un pas modifié : la surbrillance se recale
  useEffect(() => {
    const i = courant.current;
    courant.current = -1;
    placer(i < 0 ? 0 : t.current / PAS_S);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pas]);

  const corriger = (i: number) =>
    setPas((ps) => ps.map((p, k) => (k === i ? { ...p, slice: (p.slice + 1) % NB, cut: false } : p)));

  const puce = (actif: boolean) =>
    `rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
      actif ? 'border-transparent text-night' : 'border-cream/15 text-cream/70 hover:border-cream/30 hover:text-cream'
    }`;
  const fond = (actif: boolean) => (actif ? { background: `linear-gradient(135deg, ${accent}, ${accent2})` } : undefined);
  const etiquette = 'text-[10px] font-bold uppercase tracking-[0.18em] text-cream/40';

  return (
    <div
      ref={boite}
      className="grid gap-5 overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] lg:gap-8"
    >
      <div className="min-w-0 space-y-4">
        {/* ── Le sample et ses tranches ──────────────────────────────── */}
        <div>
          <p className={etiquette}>{tx.sample}</p>
          <div className="mt-2 hidden gap-px sm:grid sm:grid-cols-[repeat(16,minmax(0,1fr))]">
            {TYPES.map((ty, k) => (
              <span key={k} className="truncate text-center text-[8px] font-bold tracking-[0.04em] lg:text-[9px]" style={{ color: couleur(ty) }}>
                {ty}
              </span>
            ))}
          </div>
          <svg aria-hidden viewBox={`0 0 ${NB * TW} 100`} preserveAspectRatio="none" className="mt-1 h-16 w-full sm:h-20">
            <rect
              ref={surbrillance}
              x="0"
              y="0"
              width={TW}
              height="100"
              rx="4"
              fill={accent}
              fillOpacity="0.22"
              stroke={accent}
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
            {donnees.map((v, k) => (
              <g key={k}>
                {k > 0 && (
                  <line x1={k * TW} y1="4" x2={k * TW} y2="96" stroke="rgba(245,232,207,0.14)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                )}
                <path d={tracer(v, k * TW)} fill="none" stroke={couleur(TYPES[k])} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          </svg>
        </div>

        {/* ── Le séquenceur ──────────────────────────────────────────── */}
        <div>
          <p className={etiquette}>{tx.sequenceur}</p>
          <div className="mt-2 grid grid-cols-8 gap-1 sm:gap-1.5 md:grid-cols-[repeat(16,minmax(0,1fr))]">
            {pas.map((p, i) => {
              const ty = TYPES[p.slice];
              return (
                <button
                  key={i}
                  type="button"
                  ref={(el) => {
                    boutons.current[i] = el;
                  }}
                  onClick={() => corriger(i)}
                  aria-label={tx.pasLabel.replace('{n}', String(i + 1)).replace('{s}', String(p.slice + 1)).replace('{note}', note(p.slice))}
                  className={`group relative flex h-14 flex-col items-center justify-center rounded-lg border text-cream outline-none transition-[transform,background-color] focus-visible:ring-2 focus-visible:ring-gold data-[on]:scale-[1.06] ${
                    i % 4 === 0 ? 'border-cream/20' : 'border-cream/[0.08]'
                  } ${p.cut ? 'bg-transparent' : 'bg-cream/[0.04]'} data-[on]:bg-cream/[0.16]`}
                >
                  {p.cut ? (
                    <span className="text-sm font-bold text-cream/30">—</span>
                  ) : (
                    <>
                      <span className="font-mono text-sm font-bold leading-none" style={{ color: couleur(ty) }}>
                        {p.slice + 1}
                      </span>
                      <span className="mt-0.5 text-[8px] font-semibold leading-none text-cream/45">{note(p.slice)}</span>
                      <span className="absolute inset-x-0 bottom-0.5 flex justify-center gap-0.5 text-[7px] font-bold leading-none">
                        {p.reverse && <span style={{ color: accent2 }}>R</span>}
                        {p.repeat > 1 && <span style={{ color: accent }}>×{p.repeat}</span>}
                        {p.pitch !== 0 && <span className="text-cream/70">{p.pitch > 0 ? `+${p.pitch}` : p.pitch}</span>}
                      </span>
                    </>
                  )}
                  <span aria-hidden className="absolute inset-x-1 top-0.5 hidden h-0.5 rounded-full group-data-[on]:block" style={{ background: accent2 }} />
                </button>
              );
            })}
          </div>
        </div>

        {/* ── La boucle reconstruite ─────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between">
            <p className={etiquette}>{tx.boucle}</p>
            {style === 0 && <p className="text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: accent2 }}>{tx.sweep}</p>}
          </div>
          <svg aria-hidden viewBox={`0 0 ${NB * TW} 100`} preserveAspectRatio="none" className="mt-2 h-16 w-full sm:h-20">
            <defs>
              <linearGradient id={`${id}-sweep`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#120810" stopOpacity="0.75" />
                <stop offset="1" stopColor="#120810" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width={NB * TW} height="100" rx="6" fill="rgba(245,232,207,0.04)" />
            {sortie.map((v, i) => (
              <g key={i}>
                {i % 4 === 0 && i > 0 && (
                  <line x1={i * TW} y1="0" x2={i * TW} y2="100" stroke="rgba(245,232,207,0.12)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                )}
                <path
                  d={tracer(v, i * TW)}
                  fill="none"
                  stroke={pas[i].cut ? 'rgba(245,232,207,0.15)' : couleur(TYPES[pas[i].slice])}
                  strokeWidth="1.4"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
            {style === 0 && <rect width={NB * TW} height="100" fill={`url(#${id}-sweep)`} />}
            <line ref={tete} x1="0" y1="0" x2="0" y2="100" stroke="#F5E8CF" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>

      {/* ── Réglages ─────────────────────────────────────────────────── */}
      <div className="flex flex-col justify-center gap-4">
        <fieldset>
          <legend className={etiquette}>{tx.style}</legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {STYLES.map((nom, i) => (
              <button key={nom} type="button" aria-pressed={style === i} onClick={() => setStyle(i)} className={puce(style === i)} style={fond(style === i)}>
                {nom}
              </button>
            ))}
          </div>
        </fieldset>
        <Glissiere
          valeur={chop}
          onChange={setChop}
          label={`${plugin.name} · ${tx.chop}`}
          bas="ORDER"
          haut="WILD"
          texte={`CHOP ${Math.round(chop * 100)} %`}
          accent={accent}
          accent2={accent2}
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setPas((ps) => encore(ps, chop, style, graine * 97 + Date.now() % 1000));
            }}
            className="flex flex-1 items-center gap-2 rounded-2xl px-4 py-2.5 text-left text-night outline-none focus-visible:ring-2 focus-visible:ring-gold"
            style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }}
          >
            <Sparkles className="h-4 w-4 flex-none" aria-hidden />
            <span className="flex flex-col">
              <span className="text-xs font-bold tracking-[0.14em]">{tx.encore}</span>
              <span className="text-[11px] text-night/75">{tx.encoreNote}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setLecture(!enLecture)}
            aria-label={enLecture ? tx.pause : tx.lire}
            className="flex w-12 flex-none items-center justify-center rounded-2xl border border-cream/15 text-cream outline-none hover:border-cream/30 focus-visible:ring-2 focus-visible:ring-gold"
          >
            {enLecture ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setGraine((g) => g + 1)}
          className="self-start text-[11px] font-semibold text-cream/50 underline-offset-4 hover:text-cream hover:underline"
        >
          {tx.autre}
        </button>
        <p className="text-xs leading-relaxed text-cream/45">{tx.hint}</p>
      </div>
    </div>
  );
}

/** Glissière horizontale accessible (souris, doigt, flèches). */
function Glissiere({
  valeur,
  onChange,
  label,
  bas,
  haut,
  texte,
  accent,
  accent2,
}: {
  valeur: number;
  onChange: (v: number) => void;
  label: string;
  bas: string;
  haut: string;
  texte: string;
  accent: string;
  accent2: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const actif = useRef(false);
  const borne = (v: number) => Math.min(1, Math.max(0, v));
  const depuis = (x: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (r && r.width) onChange(Math.round(borne((x - r.left) / r.width) * 100) / 100);
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const pas: Record<string, number> = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.25, PageDown: -0.25 };
    let v: number | null = null;
    if (e.key in pas) v = valeur + pas[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 1;
    if (v === null) return;
    e.preventDefault();
    onChange(Math.round(borne(v) * 100) / 100);
  };
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-cream/45">
        <span>{bas}</span>
        <span className="text-sm tabular-nums text-cream">{texte}</span>
        <span>{haut}</span>
      </div>
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(valeur * 100)}
        aria-valuetext={texte}
        onPointerDown={(e) => {
          actif.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          depuis(e.clientX);
        }}
        onPointerMove={(e) => {
          if (actif.current) depuis(e.clientX);
        }}
        onPointerUp={() => {
          actif.current = false;
        }}
        onPointerCancel={() => {
          actif.current = false;
        }}
        onKeyDown={onKey}
        className="relative mt-1 h-9 cursor-pointer touch-pan-y rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-cream/10" />
        <div
          className="absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full"
          style={{ width: `${valeur * 100}%`, background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
        />
        <div
          className="absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#120810] shadow-lg"
          style={{ left: `${valeur * 100}%`, background: accent2 }}
        />
      </div>
    </div>
  );
}
