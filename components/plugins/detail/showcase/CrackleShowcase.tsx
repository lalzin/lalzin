'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Crackle : un seul knob, GRAIN, qui fait entrer les effets lo-fi un par un.
 * Les courbes sont celles du plugin (crackle/Source/GrainMap.h) : chaque
 * effet arrive à son moment (le vinyle tout de suite, le bitcrush seulement
 * après 70 %…). À gauche le disque tourne, avec ses poussières et son
 * pleurage ; à droite le son se dégrade en direct ; dessous, la part de
 * chaque effet pour la valeur de GRAIN.
 */

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const c01 = (x: number) => Math.min(1, Math.max(0, x));

/** GrainMap.h, à l'identique. */
const COURBES = {
  band: (g: number) => Math.pow(c01(g), 1.2),
  wow: (g: number) => 0.7 * sstep(0.2, 0.6, g) + 0.3 * c01((g - 0.6) / 0.4),
  flutter: (g: number) => sstep(0.3, 0.8, g),
  hiss: (g: number) => sstep(0, 0.6, g),
  saturation: (g: number) => (g < 0.4 ? (0.3 * c01(g)) / 0.4 : 0.3 + (0.7 * (c01(g) - 0.4)) / 0.6),
  vinyl: (g: number) => sstep(0, 0.35, g),
  dropout: (g: number) => c01((g - 0.5) / 0.5),
  crush: (g: number) => c01((g - 0.7) / 0.3),
  radio: (g: number) => 0.8 * sstep(0.55, 0.95, g),
};
type Effet = keyof typeof COURBES;

const NOMS: Record<Effet, { fr: string; en: string }> = {
  vinyl: { fr: 'Vinyle', en: 'Vinyl' },
  hiss: { fr: 'Souffle', en: 'Hiss' },
  band: { fr: 'Bande', en: 'Band' },
  saturation: { fr: 'Saturation', en: 'Saturation' },
  wow: { fr: 'Wow', en: 'Wow' },
  flutter: { fr: 'Flutter', en: 'Flutter' },
  dropout: { fr: 'Coupures', en: 'Dropouts' },
  radio: { fr: 'Radio', en: 'Radio' },
  crush: { fr: 'Bitcrush', en: 'Bitcrush' },
};
const ORDRE: Effet[] = ['vinyl', 'hiss', 'band', 'saturation', 'wow', 'flutter', 'dropout', 'radio', 'crush'];

const TXT = {
  fr: {
    grain: 'Grain',
    hint: 'GRAIN à 0 : le son intact. Chaque effet suit GRAIN (AUTO) tant qu’on ne touche pas son knob.',
  },
  en: {
    grain: 'Grain',
    hint: 'GRAIN at 0: the sound untouched. Each effect follows GRAIN (AUTO) until you touch its own knob.',
  },
};

const W = 600;
const H = 200;
const N = 200;
const hash = (x: number) => {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Le son à l'instant t (secondes) pour une valeur de GRAIN : un tracé SVG. */
function onde(g: number, t: number): string {
  const e = Object.fromEntries(ORDRE.map((k) => [k, COURBES[k](g)])) as Record<Effet, number>;
  const niveaux = Math.round(40 - 34 * e.crush);
  const tenue = 1 + Math.round(e.crush * 5);
  const drive = 1 + 4 * e.saturation;
  const trem = 1 - 0.35 * e.radio + 0.35 * e.radio * Math.sin(t * 11);
  // Coupure : une fenêtre qui passe, de plus en plus souvent.
  const trou = e.dropout > 0 && hash(Math.floor(t * 1.5)) < e.dropout * 0.8 ? hash(Math.floor(t * 1.5) + 3) * N : -999;
  let d = '';
  let tenu = 0;
  for (let i = 0; i < N; i++) {
    const j = i - (i % tenue);
    let x = j * 3 + t * 90;
    x += e.wow * 9 * Math.sin(t * 1.6 + j * 0.012) + e.flutter * 2.2 * Math.sin(j * 0.35 + t * 23);
    const aigus = 1 - 0.75 * e.band;
    let s =
      0.62 * Math.sin(x * 0.045) + 0.3 * aigus * Math.sin(x * 0.13 + 1) + 0.16 * aigus * aigus * Math.sin(x * 0.41);
    s = Math.tanh(s * drive) / Math.tanh(drive);
    s *= trem;
    if (Math.abs(i - trou) < 14) s *= 0.12;
    s += (hash(i * 0.73 + Math.floor(t * 30)) * 2 - 1) * 0.13 * e.hiss;
    // Craquements : rares, brefs, plus nombreux avec VINYL.
    if (hash(i * 1.31 + Math.floor(t * 12) * 7.7) < 0.012 * e.vinyl) s += (hash(i + t) < 0.5 ? -1 : 1) * 0.85;
    if (i % tenue === 0) tenu = Math.round(s * niveaux) / niveaux;
    const y = H / 2 - Math.max(-1.1, Math.min(1.1, tenu)) * 72;
    d += `${d ? 'L' : 'M'}${((i / (N - 1)) * W).toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

export default function CrackleShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2, background } = plugin.colors;
  const id = 'gk-cr';

  const [grain, setGrain] = useState(0.55);
  const grainRef = useRef(grain);
  grainRef.current = grain;

  const carte = useRef<HTMLDivElement>(null);
  const inView = useInView(carte, { amount: 0.25 });
  const disque = useRef<SVGGElement>(null);
  const trace = useRef<SVGPathElement>(null);
  const halo = useRef<SVGPathElement>(null);
  const etincelles = useRef<(SVGCircleElement | null)[]>([]);
  const temps = useRef(0);
  const angle = useRef(0);

  const dessiner = (t: number) => {
    const d = onde(grainRef.current, t);
    trace.current?.setAttribute('d', d);
    halo.current?.setAttribute('d', d);
  };

  // GRAIN change : le son se redessine tout de suite (même à l'arrêt).
  useEffect(() => {
    dessiner(temps.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grain]);

  useEffect(() => {
    if (calm || !inView || !visible) return;
    let raf = 0;
    let avant = performance.now();
    let derniere = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - avant) / 1000);
      avant = now;
      temps.current += dt;
      const g = grainRef.current;
      // 33 tours : un peu plus d'un demi-tour par seconde, que le pleurage fait vaciller.
      const wow = COURBES.wow(g);
      angle.current += dt * 200 * (1 + wow * 0.12 * Math.sin(temps.current * 1.6));
      disque.current?.setAttribute('transform', `rotate(${(angle.current % 360).toFixed(2)} 150 150)`);
      // Poussières : des éclats qui s'allument au hasard, plus souvent avec VINYL.
      const vinyl = COURBES.vinyl(g);
      etincelles.current.forEach((el) => {
        if (!el) return;
        const o = Number(el.getAttribute('opacity') ?? 0) * 0.86;
        if (o < 0.05 && Math.random() < vinyl * 0.05) {
          const a = Math.random() * Math.PI * 2;
          const r = 40 + Math.random() * 95;
          el.setAttribute('cx', (150 + r * Math.cos(a)).toFixed(1));
          el.setAttribute('cy', (150 + r * Math.sin(a)).toFixed(1));
          el.setAttribute('opacity', '1');
        } else el.setAttribute('opacity', o.toFixed(3));
      });
      // Le son : 30 images par seconde suffisent.
      if (now - derniere > 33) {
        derniere = now;
        dessiner(temps.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  return (
    <div ref={carte} className="relative overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] p-4 sm:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-10 h-56 w-72 rounded-full opacity-30 blur-3xl"
        style={{ background: accent }}
      />
      <div className="relative grid items-center gap-5 md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
        {/* Le disque, vu de dessus */}
        <div className="relative mx-auto w-full max-w-[17rem]">
          <svg aria-hidden viewBox="0 0 300 300" className="block h-auto w-full">
            <defs>
              <radialGradient id={`${id}-v`} cx="0.5" cy="0.5" r="0.5">
                <stop offset="0" stopColor="#1d1218" />
                <stop offset="1" stopColor="#0a0508" />
              </radialGradient>
              <linearGradient id={`${id}-l`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={accent} />
                <stop offset="1" stopColor={accent2} />
              </linearGradient>
            </defs>
            <rect x="6" y="6" width="288" height="288" rx="28" fill={background} stroke="rgba(245,232,207,0.1)" />
            <g ref={disque}>
              <circle cx="150" cy="150" r="136" fill={`url(#${id}-v)`} />
              {Array.from({ length: 16 }, (_, k) => (
                <circle
                  key={k}
                  cx="150"
                  cy="150"
                  r={52 + k * 5.4}
                  fill="none"
                  stroke="rgba(245,232,207,1)"
                  strokeOpacity={k % 5 === 0 ? 0.09 : 0.04}
                />
              ))}
              {/* Reflet : il tourne avec le disque, on voit la rotation */}
              <path d="M150 20 A130 130 0 0 1 262 85 L150 150 Z" fill="rgba(245,232,207,0.05)" />
              <circle cx="150" cy="150" r="44" fill={`url(#${id}-l)`} />
              <text
                x="150"
                y="146"
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fill="#160912"
                style={{ fontFamily: 'inherit' }}
              >
                {plugin.name}
              </text>
              <text x="150" y="162" textAnchor="middle" fontSize="8" fill="#160912" opacity="0.7">
                33 ⅓
              </text>
              <circle cx="150" cy="150" r="4" fill="#160912" />
            </g>
            {Array.from({ length: 8 }, (_, k) => (
                <circle
                  key={k}
                  ref={(el) => {
                    etincelles.current[k] = el;
                  }}
                  cx="150"
                  cy="150"
                  r="2.2"
                  fill="#F5E8CF"
                  opacity="0"
                />
              ))}
            {/* Bras de lecture */}
            <g stroke="rgba(245,232,207,0.75)" strokeLinecap="round">
              <circle cx="262" cy="46" r="11" fill="#2a1a24" strokeWidth="2" />
              <path d="M262 46 L248 150 L222 196" fill="none" strokeWidth="4" />
              <rect x="212" y="190" width="18" height="12" rx="3" fill={accent2} stroke="none" transform="rotate(-30 221 196)" />
            </g>
          </svg>
          {mascotte && (
            <div className="pointer-events-none absolute -bottom-2 -left-2 w-16 sm:w-20">
              <Image
                src={pluginImage(plugin.slug, 'mascot.webp')}
                alt=""
                width={mW}
                height={mH}
                sizes="80px"
                className={`h-auto w-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.5)] ${calm ? '' : 'gk-float'}`}
              />
            </div>
          )}
        </div>

        {/* Le son qui se dégrade, et la part de chaque effet */}
        <div className="min-w-0">
          <div className="overflow-hidden rounded-2xl border border-cream/10" style={{ background }}>
            <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-36 w-full sm:h-44">
              <defs>
                <linearGradient id={`${id}-o`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor={accent} />
                  <stop offset="1" stopColor={accent2} />
                </linearGradient>
                <filter id={`${id}-f`} x="-5%" y="-30%" width="110%" height="160%">
                  <feGaussianBlur stdDeviation="4" />
                </filter>
              </defs>
              <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke="rgba(245,232,207,0.08)" vectorEffect="non-scaling-stroke" />
              <path
                ref={halo}
                d={onde(grain, 0)}
                fill="none"
                stroke={`url(#${id}-o)`}
                strokeWidth="6"
                opacity="0.3"
                filter={`url(#${id}-f)`}
                vectorEffect="non-scaling-stroke"
              />
              <path
                ref={trace}
                d={onde(grain, 0)}
                fill="none"
                stroke={`url(#${id}-o)`}
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>

          <ul className="mt-3 grid grid-cols-3 gap-x-3 gap-y-2 sm:grid-cols-9">
            {ORDRE.map((k) => {
              const v = COURBES[k](grain);
              return (
                <li key={k} className="min-w-0">
                  <div className="relative h-10 overflow-hidden rounded-md bg-cream/[0.06] sm:h-14">
                    <span
                      className="absolute inset-x-0 bottom-0 rounded-md transition-[height] duration-150"
                      style={{
                        height: `${(v * 100).toFixed(1)}%`,
                        background: `linear-gradient(to top, ${accent}, ${accent2})`,
                        opacity: 0.35 + 0.65 * v,
                      }}
                    />
                  </div>
                  <p className={`mt-1 truncate text-[10px] font-semibold ${v > 0.02 ? 'text-cream/80' : 'text-cream/35'}`}>
                    {NOMS[k][lang] ?? NOMS[k].fr}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* GRAIN */}
      <div className="relative mt-5 flex items-center gap-4">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/45">{tx.grain}</span>
        <Curseur valeur={grain} onChange={setGrain} label={tx.grain} accent={accent} accent2={accent2} />
      </div>
      <p className="relative mt-3 text-xs text-cream/50">{tx.hint}</p>
    </div>
  );
}

/** Curseur horizontal accessible (souris, doigt, flèches). */
function Curseur({
  valeur,
  onChange,
  label,
  accent,
  accent2,
}: {
  valeur: number;
  onChange: (v: number) => void;
  label: string;
  accent: string;
  accent2: string;
}) {
  const piste = useRef<HTMLDivElement>(null);
  const depuis = (clientX: number) => {
    const r = piste.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    onChange(Math.min(1, Math.max(0, (clientX - r.left) / r.width)));
  };
  return (
    <div className="flex flex-1 items-center gap-3">
      <div
        ref={piste}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(valeur * 100)}
        aria-valuetext={`${Math.round(valeur * 100)} %`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          depuis(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) depuis(e.clientX);
        }}
        onKeyDown={(e) => {
          const pas: Record<string, number> = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 };
          if (e.key in pas) {
            e.preventDefault();
            onChange(Math.min(1, Math.max(0, valeur + pas[e.key])));
          } else if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            onChange(e.key === 'Home' ? 0 : 1);
          }
        }}
        className="relative h-8 flex-1 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <span className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-cream/10" />
        <span
          className="absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full"
          style={{ width: `${valeur * 100}%`, background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
        />
        <span
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-night shadow-lg"
          style={{ left: `${valeur * 100}%`, background: accent2 }}
        />
      </div>
      <span className="w-12 text-right font-mono text-sm font-bold tabular-nums text-cream">
        {Math.round(valeur * 100)}&nbsp;%
      </span>
    </div>
  );
}
