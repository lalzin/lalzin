'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Kick Lock : l'oscilloscope d'une collision kick + sub.
 * En haut le kick (blanc) et le sub de la basse (couleur), passé dans la
 * courbe de ducking ; en bas leur somme. LOCK éteint : la note de basse
 * tombe sur le kick avec une phase quelconque, et la somme se creuse là où
 * les deux s'opposent (zones rouges). LOCK allumé : Kick Lock tourne la
 * phase du sub pour qu'il s'additionne au kick sur toute la collision
 * (en PRECISE, il compare le kick au sub qui arrive et choisit la meilleure
 * rotation : c'est exactement ce que calcule `meilleurePhase`).
 *
 * Noms repris du plugin (KickLockProcessor.cpp / KickLockEditor.cpp) :
 * LOCK, SHAPE (Exponential, Linear, S-curve, Bounce), MIX (DRY → WET),
 * états LOCKED / IN PHASE / OFF PHASE.
 */

const TXT = {
  fr: {
    kick: 'Kick',
    sub: 'Sub de la basse',
    somme: 'Kick + sub',
    energie: 'Énergie du bas',
    nouveau: 'Nouveau kick',
    hint: 'Allume LOCK et regarde la somme se remplir · change la courbe de ducking',
    mix: 'Mix de Kick Lock',
  },
  en: {
    kick: 'Kick',
    sub: 'Bass sub',
    somme: 'Kick + sub',
    energie: 'Low-end energy',
    nouveau: 'New kick',
    hint: 'Turn LOCK on and watch the sum fill up · change the ducking curve',
    mix: 'Kick Lock mix',
  },
};

const FORMES = ['Exponential', 'Linear', 'S-curve', 'Bounce'] as const;
type Forme = (typeof FORMES)[number];

/* ── Le signal ─────────────────────────────────────────────────── */
const T = 0.16; // fenêtre de 160 ms
const N = 400; // points de calcul
const W = 1000;
const LANE = 130;
const HAUT1 = 10;
const HAUT2 = 175;
const SUB_HZ = 55;
const RELACHE = 0.12; // le ducking remonte en 120 ms
const TAU = Math.PI * 2;

/** Kick : un sinus dont la hauteur tombe vite (150 → 50 Hz), qui s'éteint. */
const KICK = Array.from({ length: N }, (_, i) => {
  const t = (i / (N - 1)) * T;
  const phase = TAU * (50 * t + 110 * 0.03 * (1 - Math.exp(-t / 0.03)));
  return Math.exp(-t / 0.085) * Math.sin(phase);
});

/** Courbe de remontée du ducking (u de 0 à 1). */
function remontee(forme: Forme, u: number): number {
  switch (forme) {
    case 'Exponential':
      return (1 - Math.exp(-5 * u)) / (1 - Math.exp(-5));
    case 'Linear':
      return u;
    case 'S-curve':
      return u * u * (3 - 2 * u);
    case 'Bounce':
      return 1 - (1 - u) * Math.abs(Math.cos(2.5 * Math.PI * u));
  }
}

function gainDucking(forme: Forme, mix: number): number[] {
  return Array.from({ length: N }, (_, i) => {
    const u = Math.min(1, ((i / (N - 1)) * T) / RELACHE);
    // MIX à fond : le sub descend jusqu'à 25 % sous le kick (pour garder la collision visible).
    return 1 - 0.75 * mix * (1 - remontee(forme, u));
  });
}

const sub = (i: number, phi: number) => 0.8 * Math.sin(TAU * SUB_HZ * ((i / (N - 1)) * T) + phi);

/** La rotation du sub qui s'additionne le mieux au kick sur toute la collision. */
function meilleurePhase(g: number[]): number {
  let a = 0;
  let b = 0;
  for (let i = 0; i < N; i++) {
    const w = TAU * SUB_HZ * ((i / (N - 1)) * T);
    a += KICK[i] * g[i] * Math.sin(w);
    b += KICK[i] * g[i] * Math.cos(w);
  }
  return Math.atan2(b, a);
}

function energie(g: number[], phi: number): number {
  let e = 0;
  for (let i = 0; i < N; i++) {
    const s = KICK[i] + g[i] * sub(i, phi);
    e += s * s;
  }
  return e;
}

const y = (v: number, haut: number, amp = 0.46) => (haut + LANE / 2 - v * LANE * amp).toFixed(1);
const chemin = (f: (i: number) => number, haut: number, amp?: number) => {
  let d = '';
  for (let i = 0; i < N; i += 2) d += `${d ? 'L' : 'M'}${((i / (N - 1)) * W).toFixed(1)} ${y(f(i), haut, amp)}`;
  return d;
};

export default function KickLockShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2 } = plugin.colors;
  const rouge = '#ff4d5e';

  const [lock, setLock] = useState(false);
  const [forme, setForme] = useState<Forme>('S-curve');
  const [mix, setMix] = useState(0.6);
  const reglages = useRef({ lock, forme, mix });
  reglages.current = { lock, forme, mix };

  const zone = useRef<HTMLDivElement>(null);
  const inView = useInView(zone, { amount: 0.25 });
  const pKick = useRef<SVGPathElement>(null);
  const pSub = useRef<SVGPathElement>(null);
  const pSomme = useRef<SVGPathElement>(null);
  const pDuck = useRef<SVGPathElement>(null);
  const zones = useRef<SVGPathElement>(null);
  const balayage = useRef<SVGRectElement>(null);
  const jauge = useRef<HTMLDivElement>(null);
  const pourcent = useRef<HTMLSpanElement>(null);
  const etat = useRef<HTMLSpanElement>(null);
  const phaseLue = useRef<HTMLSpanElement>(null);
  const phiLibre = useRef(2.6);
  const id = 'gk-kl-show';

  /** Un nouveau coup de kick : la phase du sub, les tracés, la jauge et l'état. */
  const frapper = (nouvellePhase: boolean) => {
    const { lock: l, forme: f, mix: m } = reglages.current;
    const g = gainDucking(f, m);
    const best = meilleurePhase(g);
    if (nouvellePhase) phiLibre.current = Math.random() * TAU;
    const phi = l ? best : phiLibre.current;
    const eMax = energie(g, best);
    const eMin = energie(g, best + Math.PI);
    const ratio = Math.max(0, Math.min(1, (energie(g, phi) - eMin) / Math.max(1e-9, eMax - eMin)));

    pKick.current?.setAttribute('d', chemin((i) => KICK[i], HAUT1));
    pSub.current?.setAttribute('d', chemin((i) => g[i] * sub(i, phi), HAUT1));
    pSomme.current?.setAttribute('d', chemin((i) => KICK[i] + g[i] * sub(i, phi), HAUT2, 0.27));
    pDuck.current?.setAttribute('d', chemin((i) => g[i] * 2 - 1, HAUT1, 0.48));

    // Zones rouges : là où kick et sub s'opposent franchement (ils s'annulent).
    let z = '';
    let debut = -1;
    for (let i = 0; i <= N; i++) {
      const k = i < N ? KICK[i] : 0;
      const s = i < N ? g[i] * sub(i, phi) : 0;
      const oppose = k * s < 0 && Math.min(Math.abs(k), Math.abs(s)) > 0.12;
      if (oppose && debut < 0) debut = i;
      if (!oppose && debut >= 0) {
        const x0 = (debut / (N - 1)) * W;
        const x1 = (i / (N - 1)) * W;
        z += `M${x0.toFixed(1)} ${HAUT2}H${x1.toFixed(1)}V${HAUT2 + LANE}H${x0.toFixed(1)}Z`;
        debut = -1;
      }
    }
    zones.current?.setAttribute('d', z);

    // Les zones rouges ne comptent que si la somme perd vraiment de l'énergie :
    // calé (LOCK), la somme est pleine même là où les ondes se croisent.
    zones.current?.setAttribute('fill-opacity', ratio > 0.9 ? '0' : '0.16');

    if (jauge.current) {
      jauge.current.style.width = `${(ratio * 100).toFixed(1)}%`;
      jauge.current.style.background = ratio > 0.85 ? `linear-gradient(90deg, ${accent}, ${accent2})` : rouge;
    }
    if (pourcent.current) pourcent.current.textContent = `${Math.round(ratio * 100)} %`;
    if (etat.current) {
      const mot = l ? 'LOCKED' : ratio > 0.85 ? 'IN PHASE' : 'OFF PHASE';
      etat.current.textContent = mot;
      etat.current.style.color = mot === 'OFF PHASE' ? rouge : accent;
      etat.current.style.borderColor = mot === 'OFF PHASE' ? `${rouge}88` : `${accent}88`;
    }
    if (phaseLue.current) {
      const deg = Math.round((((phi - best) * 180) / Math.PI + 540) % 360) - 180;
      phaseLue.current.textContent = `${deg > 0 ? '+' : ''}${deg}°`;
    }
  };

  // Un réglage change : on redessine le coup en cours (même phase libre).
  useEffect(() => {
    frapper(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lock, forme, mix]);

  // Un kick toutes les 1,2 s, tracé comme un oscilloscope qui balaye.
  useEffect(() => {
    const r = balayage.current;
    if (calm || !inView || !visible) {
      r?.setAttribute('width', String(W));
      return;
    }
    let raf = 0;
    let debut = performance.now();
    frapper(true);
    const tick = (now: number) => {
      let s = (now - debut) / 1000;
      if (s > 1.2) {
        debut = now;
        s = 0;
        frapper(true);
      }
      r?.setAttribute('width', (Math.min(1, s / 0.45) * W).toFixed(1));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  const mixKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Home') setMix(0);
    if (e.key === 'End') setMix(1);
  };

  const mascotteOk = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  return (
    <div
      ref={zone}
      className="overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_15rem]">
        {/* Oscilloscope */}
        <div className="relative border-b border-cream/10 p-4 lg:border-b-0 lg:border-r">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
            <span className="flex items-center gap-1.5 text-cream/70">
              <span className="h-0.5 w-4 rounded bg-cream" /> {tx.kick}
            </span>
            <span className="flex items-center gap-1.5" style={{ color: accent2 }}>
              <span className="h-0.5 w-4 rounded" style={{ background: accent2 }} /> {tx.sub}
            </span>
            <span className="flex items-center gap-1.5 text-cream/45">
              <span className="h-0 w-4 border-t border-dashed border-cream/50" /> SHAPE
            </span>
            <span className="ml-auto font-mono normal-case tracking-normal text-cream/40">0 – 160 ms</span>
          </div>
          <svg aria-hidden viewBox={`0 0 ${W} ${HAUT2 + LANE + 8}`} preserveAspectRatio="none" className="h-64 w-full sm:h-72">
            <defs>
              <clipPath id={`${id}-c`}>
                <rect ref={balayage} x="0" y="0" width={W} height={HAUT2 + LANE + 8} />
              </clipPath>
              <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor={accent} />
                <stop offset="1" stopColor={accent2} />
              </linearGradient>
            </defs>
            <rect x="0" y={HAUT1} width={W} height={LANE} rx="10" fill="rgba(245,232,207,0.03)" />
            <rect x="0" y={HAUT2} width={W} height={LANE} rx="10" fill="rgba(245,232,207,0.03)" />
            <line x1="0" x2={W} y1={HAUT1 + LANE / 2} y2={HAUT1 + LANE / 2} stroke="rgba(245,232,207,0.1)" vectorEffect="non-scaling-stroke" />
            <line x1="0" x2={W} y1={HAUT2 + LANE / 2} y2={HAUT2 + LANE / 2} stroke="rgba(245,232,207,0.1)" vectorEffect="non-scaling-stroke" />
            <g clipPath={`url(#${id}-c)`}>
              <path ref={zones} fill={rouge} fillOpacity="0.16" />
              <path ref={pDuck} fill="none" stroke="rgba(245,232,207,0.45)" strokeDasharray="5 6" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
              <path ref={pKick} fill="none" stroke="#F5E8CF" strokeOpacity="0.85" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
              <path ref={pSub} fill="none" stroke={accent2} strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
              <path ref={pSomme} fill="none" stroke={`url(#${id}-g)`} strokeWidth="2.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </g>
          </svg>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/45">{tx.somme}</p>
        </div>

        {/* Panneau de réglage */}
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-pressed={lock}
              onClick={() => setLock((l) => !l)}
              className="rounded-xl border-2 px-5 py-2.5 font-display text-lg font-bold tracking-[0.15em] transition-colors"
              style={
                lock
                  ? { background: `linear-gradient(135deg, ${accent}, ${accent2})`, borderColor: 'transparent', color: '#120810', boxShadow: `0 0 24px ${accent}77` }
                  : { borderColor: 'rgba(245,232,207,0.25)', color: 'rgba(245,232,207,0.8)' }
              }
            >
              LOCK
            </button>
            <span ref={etat} className="rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.12em]">
              OFF PHASE
            </span>
            {mascotteOk && (
              <div className={`pointer-events-none ml-auto w-12 ${calm ? '' : 'gk-float'}`}>
                <Image src={pluginImage(plugin.slug, 'mascot.webp')} alt="" width={mW} height={mH} sizes="48px" className="h-auto w-full" />
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/50">
              <span>{tx.energie}</span>
              <span className="font-mono tracking-normal text-cream">
                <span ref={pourcent}>–</span> · <span ref={phaseLue} />
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-cream/10">
              <div ref={jauge} className="h-full rounded-full transition-[width] duration-300 ease-out" style={{ width: '0%' }} />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/50">SHAPE</p>
            <div className="flex flex-wrap gap-1.5">
              {FORMES.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={forme === f}
                  onClick={() => setForme(f)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    forme === f ? 'text-night' : 'border-cream/15 text-cream/70 hover:text-cream'
                  }`}
                  style={forme === f ? { background: accent, borderColor: 'transparent' } : undefined}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 flex justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/50">
              <span>DRY</span>
              <span>MIX {Math.round(mix * 100)}&nbsp;%</span>
              <span>WET</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(mix * 100)}
              aria-label={tx.mix}
              onChange={(e) => setMix(Number(e.target.value) / 100)}
              onKeyDown={mixKey}
              className="w-full touch-pan-y"
              style={{ accentColor: accent }}
            />
          </label>

          <button
            type="button"
            onClick={() => frapper(true)}
            className="self-start rounded-full border border-cream/20 px-4 py-2 text-xs font-semibold text-cream/80 hover:border-cream/40 hover:text-cream"
          >
            {tx.nouveau}
          </button>
        </div>
      </div>
      <p className="border-t border-cream/10 px-5 py-3 text-xs text-cream/45">{tx.hint}</p>
    </div>
  );
}
