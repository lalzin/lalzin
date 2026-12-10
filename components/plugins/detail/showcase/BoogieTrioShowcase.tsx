'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Boogie Trio : le chorus à trois voix des string machines.
 * D'après BoogieTrioDsp.h : le son sec garde le centre (phase et niveau
 * intacts), trois voix façon BBD modulées par des LFO décalés de 0°, 120°
 * et 240° partent sur les côtés ; VINTAGE ajoute un passe-bas à 7 kHz et une
 * saturation douce ; WIDE élargit la stéréo. Le knob va de SOLO (une voix,
 * le son sec) à TRIO. RATE et DEPTH sont deux des réglages du panneau « ⋯ ».
 *
 * En haut, Velvet au centre et ses trois clones, un par voix, qui ondulent
 * au rythme de leur LFO ; au milieu les trois LFO ; en bas l'onde sèche,
 * fine, et les trois voix qui l'épaississent.
 */

const TAU = Math.PI * 2;
const W = 800;
const PHASES = [0, TAU / 3, (2 * TAU) / 3];

const TXT = {
  fr: {
    knob: 'Knob principal',
    rate: 'Rate',
    depth: 'Depth',
    reglages: 'Dans le panneau « ⋯ »',
    vintage: 'VINTAGE',
    vintageNote: 'couleur BBD',
    wide: 'WIDE',
    wideNote: 'stéréo large',
    sec: 'Son sec, au centre',
    solo: 'SOLO · une voix',
    trio: 'TRIO · trois voix',
    lfo: 'LFO à 0°, 120°, 240°',
    onde: 'L’onde',
    g: 'G',
    d: 'D',
    hint: 'À 0 % une seule voix, à 100 % un trio. Le centre reste en phase.',
  },
  en: {
    knob: 'Main knob',
    rate: 'Rate',
    depth: 'Depth',
    reglages: 'In the “⋯” panel',
    vintage: 'VINTAGE',
    vintageNote: 'BBD colour',
    wide: 'WIDE',
    wideNote: 'wide stereo',
    sec: 'Dry sound, in the centre',
    solo: 'SOLO · one voice',
    trio: 'TRIO · three voices',
    lfo: 'LFOs at 0°, 120°, 240°',
    onde: 'The wave',
    g: 'L',
    d: 'R',
    hint: 'One voice at 0 %, a trio at 100 %. The centre stays in phase.',
  },
};

/** Le son d'entrée : une onde riche en harmoniques (cordes). VINTAGE l'arrondit. */
function source(x: number, vintage: boolean): number {
  const h = vintage ? 0.35 : 1;
  const v = Math.sin((TAU * x) / 120) + h * (0.42 * Math.sin((TAU * x) / 40) + 0.22 * Math.sin((TAU * x) / 24));
  const brut = v / (1 + 0.64 * h);
  return vintage ? Math.tanh(1.8 * brut) / Math.tanh(1.8) : brut;
}

export default function BoogieTrioShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const { accent, accent2 } = plugin.colors;
  const couleurs = [accent, accent2, '#F5E8CF'];
  const calm = useCalm();
  const visible = usePageVisible();
  const boite = useRef<HTMLDivElement>(null);
  const inView = useInView(boite, { amount: 0.2 });
  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  const [amount, setAmount] = useState(0.75);
  const [rate, setRate] = useState(0.5);
  const [depth, setDepth] = useState(0.5);
  const [vintage, setVintage] = useState(false);
  const [wide, setWide] = useState(false);

  const etat = useRef({ amount, rate, depth, vintage, wide });
  etat.current = { amount, rate, depth, vintage, wide };

  const clones = useRef<(HTMLDivElement | null)[]>([]);
  const lfos = useRef<(SVGPathElement | null)[]>([]);
  const voix = useRef<(SVGPathElement | null)[]>([]);
  const sec = useRef<SVGPathElement>(null);
  const phase = useRef(0);
  const defile = useRef(0);

  /** Image courante (DOM direct). */
  const dessiner = () => {
    const { amount: a, depth: dp, vintage: vt, wide: wd } = etat.current;
    const ph = phase.current;
    const ecart = (wd ? 44 : 28) * Math.min(1, a * 1.4);
    const prof = a * (0.35 + 0.65 * dp);

    // Clones de Velvet : un par voix, placés G / centre / D, ondulant avec leur LFO
    PHASES.forEach((p0, k) => {
      const el = clones.current[k];
      if (!el) return;
      const s = Math.sin(ph + p0);
      const base = (k - 1) * ecart;
      const x = base + s * 3 * prof;
      const y = -s * 10 * prof - (k === 1 ? 14 * Math.min(1, a * 1.5) : 0);
      el.style.left = `${(50 + x).toFixed(2)}%`;
      el.style.transform = `translate(-50%, ${y.toFixed(1)}px) rotate(${(s * 6 * prof).toFixed(2)}deg) scale(${(0.72 + 0.12 * a).toFixed(3)})`;
      el.style.opacity = Math.min(0.85, a * 1.3).toFixed(3);
    });

    // Les trois LFO
    PHASES.forEach((p0, k) => {
      const el = lfos.current[k];
      if (!el) return;
      let d = '';
      for (let x = 0; x <= W; x += 8) {
        const y = 40 - Math.sin((TAU * x) / 400 - ph + p0) * 28 * Math.max(0.06, prof);
        d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
      }
      el.setAttribute('d', d);
    });

    // L'onde sèche et les trois voix retardées (le retard suit chaque LFO)
    const o = defile.current;
    let dSec = '';
    for (let x = 0; x <= W; x += 3) dSec += `${x ? 'L' : 'M'}${x} ${(60 - source(x + o, vt) * 40).toFixed(1)}`;
    sec.current?.setAttribute('d', dSec);
    PHASES.forEach((p0, k) => {
      const el = voix.current[k];
      if (!el) return;
      let d = '';
      for (let x = 0; x <= W; x += 3) {
        const retard = 6 + 14 * prof * (1 + Math.sin(ph + p0 + x / 260));
        const y = 60 - source(x + o - retard, vt) * 40 * (0.85 + 0.1 * k);
        d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
      }
      el.setAttribute('d', d);
      el.setAttribute('stroke-opacity', (0.7 * Math.min(1, a * 1.3)).toFixed(3));
    });
  };

  // Boucle : seulement visible ; version calme : immobile
  useEffect(() => {
    if (calm || !inView || !visible) return;
    let raf = 0;
    let avant = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - avant) / 1000);
      avant = now;
      // RATE : de 0,15 à 2,4 Hz environ (le chorus lent des string machines au centre)
      phase.current = (phase.current + dt * TAU * (0.15 + 2.25 * Math.pow(etat.current.rate, 1.6))) % TAU;
      defile.current = (defile.current + dt * 60) % 1200;
      dessiner();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  // À l'arrêt, chaque réglage se voit tout de suite
  useEffect(() => {
    dessiner();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amount, rate, depth, vintage, wide]);

  const bascule = (actif: boolean) =>
    `flex flex-col items-start rounded-2xl border px-4 py-2.5 text-left transition-colors ${
      actif ? 'border-transparent text-night' : 'border-cream/15 text-cream/75 hover:border-cream/30'
    }`;
  const fond = (actif: boolean) => (actif ? { background: `linear-gradient(135deg, ${accent}, ${accent2})` } : undefined);
  const pc = (v: number) => `${Math.round(v * 100)} %`;

  return (
    <div
      ref={boite}
      className="grid gap-5 overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:gap-8"
    >
      <div className="min-w-0">
        {/* ── Le champ stéréo : Velvet et ses clones ──────────────────── */}
        <div className="relative h-44 overflow-hidden rounded-2xl border border-cream/[0.06] sm:h-52">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-[15%] bottom-0 h-3/4 opacity-40 blur-3xl"
            style={{ background: `radial-gradient(50% 60% at 50% 70%, ${accent}, transparent 70%)` }}
          />
          <div aria-hidden className="absolute inset-x-4 bottom-6 h-px bg-cream/10" />
          <span className="absolute bottom-2 left-3 text-[10px] font-bold text-cream/45">{tx.g}</span>
          <span className="absolute bottom-2 right-3 text-[10px] font-bold text-cream/45">{tx.d}</span>
          {mascotte ? (
            <>
              {PHASES.map((_, k) => (
                <div
                  key={k}
                  ref={(el) => {
                    clones.current[k] = el;
                  }}
                  aria-hidden
                  className="absolute bottom-6 w-[22%] max-w-[7.5rem] origin-bottom"
                  style={{ left: '50%', opacity: 0, filter: `drop-shadow(0 0 14px ${couleurs[k]}) saturate(0.6)` }}
                >
                  <Image
                    src={pluginImage(plugin.slug, 'mascot.webp')}
                    alt=""
                    width={mW}
                    height={mH}
                    sizes="120px"
                    className="h-auto w-full opacity-80"
                  />
                </div>
              ))}
              <div className="absolute bottom-6 left-1/2 w-[24%] max-w-[8rem] -translate-x-1/2">
                <Image
                  src={pluginImage(plugin.slug, 'mascot.webp')}
                  alt=""
                  width={mW}
                  height={mH}
                  sizes="130px"
                  className="h-auto w-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.6)]"
                />
              </div>
            </>
          ) : (
            PHASES.map((_, k) => (
              <div
                key={k}
                ref={(el) => {
                  clones.current[k] = el;
                }}
                aria-hidden
                className="absolute bottom-10 h-10 w-10 rounded-full"
                style={{ left: '50%', background: couleurs[k] }}
              />
            ))
          )}
          <span className="absolute left-3 top-3 rounded-full border border-cream/10 bg-night-deep/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-cream/65">
            {amount < 0.02 ? tx.solo : tx.trio}
          </span>
        </div>

        {/* ── Les trois LFO ──────────────────────────────────────────── */}
        <div className="mt-3 flex items-center gap-3">
          <span className="w-16 flex-none text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-cream/40 sm:w-20">
            {tx.lfo}
          </span>
          <svg aria-hidden viewBox={`0 0 ${W} 80`} preserveAspectRatio="none" className="h-12 w-full min-w-0">
            {PHASES.map((_, k) => (
              <path
                key={k}
                ref={(el) => {
                  lfos.current[k] = el;
                }}
                fill="none"
                stroke={couleurs[k]}
                strokeOpacity="0.85"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        </div>

        {/* ── L'onde : sèche, puis épaissie par les voix ─────────────── */}
        <div className="mt-2 flex items-center gap-3">
          <span className="w-16 flex-none text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-cream/40 sm:w-20">
            {tx.onde}
          </span>
          <svg aria-hidden viewBox={`0 0 ${W} 120`} preserveAspectRatio="none" className="h-20 w-full min-w-0">
            {PHASES.map((_, k) => (
              <path
                key={k}
                ref={(el) => {
                  voix.current[k] = el;
                }}
                fill="none"
                stroke={couleurs[k]}
                strokeWidth="2.4"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path ref={sec} fill="none" stroke="#F5E8CF" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>

      {/* ── Réglages ─────────────────────────────────────────────────── */}
      <div className="flex flex-col justify-center gap-4">
        <Glissiere
          valeur={amount}
          onChange={setAmount}
          label={`${plugin.name} · ${tx.knob}`}
          bas="SOLO"
          haut="TRIO"
          texte={pc(amount)}
          accent={accent}
          accent2={accent2}
          grande
        />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={vintage} onClick={() => setVintage(!vintage)} className={bascule(vintage)} style={fond(vintage)}>
            <span className="text-xs font-bold tracking-[0.14em]">{tx.vintage}</span>
            <span className={`text-[11px] ${vintage ? 'text-night/75' : 'text-cream/45'}`}>{tx.vintageNote}</span>
          </button>
          <button type="button" aria-pressed={wide} onClick={() => setWide(!wide)} className={bascule(wide)} style={fond(wide)}>
            <span className="text-xs font-bold tracking-[0.14em]">{tx.wide}</span>
            <span className={`text-[11px] ${wide ? 'text-night/75' : 'text-cream/45'}`}>{tx.wideNote}</span>
          </button>
        </div>
        <div className="rounded-2xl border border-cream/10 p-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cream/40">{tx.reglages}</p>
          <div className="mt-2 space-y-2">
            <Glissiere valeur={rate} onChange={setRate} label={tx.rate} bas="RATE" haut="" texte={pc(rate)} accent={accent} accent2={accent2} />
            <Glissiere valeur={depth} onChange={setDepth} label={tx.depth} bas="DEPTH" haut="" texte={pc(depth)} accent={accent} accent2={accent2} />
          </div>
        </div>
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
  grande = false,
}: {
  valeur: number;
  onChange: (v: number) => void;
  label: string;
  bas: string;
  haut: string;
  texte: string;
  accent: string;
  accent2: string;
  grande?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const actif = useRef(false);
  const borne = (v: number) => Math.min(1, Math.max(0, v));
  const depuis = (x: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (r && r.width) onChange(borne((x - r.left) / r.width));
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const pas: Record<string, number> = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.2, PageDown: -0.2 };
    let v: number | null = null;
    if (e.key in pas) v = valeur + pas[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 1;
    if (v === null) return;
    e.preventDefault();
    onChange(borne(v));
  };
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-cream/45">
        <span>{bas}</span>
        <span className={`tabular-nums text-cream ${grande ? 'text-sm' : ''}`}>{texte}</span>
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
        className={`relative mt-1 cursor-pointer touch-pan-y rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold ${grande ? 'h-9' : 'h-7'}`}
      >
        <div className={`absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-full bg-cream/10 ${grande ? 'h-2' : 'h-1.5'}`} />
        <div
          className={`absolute left-0 top-1/2 -translate-y-1/2 rounded-full ${grande ? 'h-2' : 'h-1.5'}`}
          style={{ width: `${valeur * 100}%`, background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
        />
        <div
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#120810] shadow-lg ${grande ? 'h-6 w-6' : 'h-4 w-4'}`}
          style={{ left: `${valeur * 100}%`, background: accent2 }}
        />
      </div>
    </div>
  );
}
