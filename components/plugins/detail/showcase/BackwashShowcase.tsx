'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Backwash : la réverbe inversée calée sur le tempo. Deux mesures de
 * batterie ; avant chaque coup retenu par HITS, un souffle monte et se coupe
 * pile sur le coup. SWELL choisit sa longueur (valeurs réelles du plugin :
 * 1/4 de temps à 1 mesure), HITS les temps qui en reçoivent un, AMOUNT
 * (le knob) sa hauteur. La tête de lecture balaie la boucle : le souffle
 * s'allume en montant et le coup flashe à l'arrivée.
 */

const TEMPS = 8; // deux mesures en 4/4
const BPM = 110;
const PX = 100; // largeur d'un temps dans le repère SVG
const W = TEMPS * PX;
const H = 200;
const MID = H / 2;

/** Choix SWELL du plugin (sans « PRESET ») : longueur en temps. */
const SWELLS: { label: string; temps: number }[] = [
  { label: '1/4 BEAT', temps: 0.25 },
  { label: '1/2 BEAT', temps: 0.5 },
  { label: '1 BEAT', temps: 1 },
  { label: '2 BEATS', temps: 2 },
  { label: '1 BAR', temps: 4 },
];

/** Choix HITS du plugin : quels coups reçoivent un souffle. */
const HITS: { label: string; garde: (t: number) => boolean }[] = [
  { label: 'ALL', garde: () => true },
  { label: '1 2 3 4', garde: (t) => Number.isInteger(t) },
  { label: 'BEAT 1', garde: (t) => t % 4 === 0 },
  { label: '2 + 4', garde: (t) => t % 4 === 1 || t % 4 === 3 },
  { label: 'LAST', garde: (t) => t % 4 === 3 },
  { label: '1 / 2 BARS', garde: (t) => t === 0 },
];

/** La boucle de batterie : position (en temps) et force du coup. */
const COUPS: { t: number; force: number; caisse: boolean }[] = [
  { t: 0, force: 1, caisse: false },
  { t: 1, force: 0.85, caisse: true },
  { t: 2, force: 0.9, caisse: false },
  { t: 2.5, force: 0.6, caisse: false },
  { t: 3, force: 0.85, caisse: true },
  { t: 4, force: 1, caisse: false },
  { t: 5, force: 0.85, caisse: true },
  { t: 6, force: 0.9, caisse: false },
  { t: 6.5, force: 0.6, caisse: false },
  { t: 7, force: 0.85, caisse: true },
];

const TXT = {
  fr: {
    swell: 'Longueur du souffle',
    hits: 'Sur quels coups',
    amount: 'Amount',
    amountLabel: 'Quantité de souffle',
    hint: 'Le souffle s’arrête pile sur le coup, en lecture : ni bounce ni reverse.',
  },
  en: {
    swell: 'Swell length',
    hits: 'On which hits',
    amount: 'Amount',
    amountLabel: 'Amount of swell',
    hint: 'The swell stops right on the hit, on playback: no bounce, no reverse.',
  },
};

/** Bruit déterministe (la texture du souffle ne bouge pas d'un rendu à l'autre). */
const bruit = (x: number) => {
  const s = Math.sin(x * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Forme d'un souffle qui finit en `fin` (x), long de `long` (x) : aire pleine, symétrique. */
function souffle(fin: number, long: number, hauteur: number, graine: number): string {
  const debut = fin - long;
  const pas = Math.max(1.5, long / 90);
  const haut: string[] = [];
  const bas: string[] = [];
  for (let x = debut; x <= fin + 0.01; x += pas) {
    const u = (x - debut) / long;
    // Montée de réverbe inversée : lente au début, de plus en plus vite.
    const env = Math.pow(u, 2.2) * hauteur;
    const n = 0.55 + 0.45 * bruit(graine + x * 0.37);
    const a = env * n * 82;
    haut.push(`${r1(x)} ${r1(MID - a)}`);
    bas.unshift(`${r1(x)} ${r1(MID + a * 0.92)}`);
  }
  return `M${haut.join('L')}L${bas.join('L')}Z`;
}

/** Le coup sec : une attaque franche qui s'éteint vite. */
function coup(x: number, force: number, caisse: boolean): string {
  let d = '';
  const long = caisse ? 46 : 36;
  for (let i = 0; i <= long; i += 1.5) {
    const env = Math.exp(-i / (caisse ? 12 : 8)) * force;
    const osc = caisse ? (bruit(x + i) * 2 - 1) : Math.sin(i * 0.55);
    d += `${d ? 'L' : 'M'}${r1(x + i)} ${r1(MID - osc * env * 80)}`;
  }
  return d;
}

export default function BackwashShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2, background } = plugin.colors;
  const id = 'gk-bw';

  const [swell, setSwell] = useState(2); // 1 BEAT
  const [hits, setHits] = useState(3); // 2 + 4
  const [amount, setAmount] = useState(0.8);

  const carte = useRef<HTMLDivElement>(null);
  const inView = useInView(carte, { amount: 0.25 });
  const tete = useRef<SVGLineElement>(null);
  const joue = useRef<SVGRectElement>(null);
  const flashs = useRef<(SVGCircleElement | null)[]>([]);
  const position = useRef(3.6); // en temps

  const retenus = useMemo(() => COUPS.filter((c) => HITS[hits].garde(c.t)), [hits]);
  const long = SWELLS[swell].temps * PX;

  // Les souffles : dessinés deux fois (boucle), pour qu'un souffle plus long
  // que l'espace avant le premier coup reparte de la fin de la boucle.
  const souffles = useMemo(
    () =>
      amount <= 0.01
        ? []
        : retenus.flatMap((c, k) =>
            [0, W].map((dec) => souffle(c.t * PX + dec, long, 0.25 + 0.75 * amount, k * 7.3 + c.t)),
          ),
    [retenus, long, amount],
  );

  const placer = (t: number) => {
    position.current = t;
    const x = t * PX;
    tete.current?.setAttribute('x1', String(x));
    tete.current?.setAttribute('x2', String(x));
    joue.current?.setAttribute('width', String(x));
    retenus.forEach((c, k) => {
      const el = flashs.current[k];
      if (!el) return;
      const dt = (t - c.t + TEMPS) % TEMPS;
      const f = dt < 0.6 ? Math.exp(-dt * 7) : 0;
      el.setAttribute('opacity', f.toFixed(3));
      el.setAttribute('r', String(8 + 26 * (1 - f)));
    });
  };

  useEffect(() => {
    placer(position.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retenus]);

  useEffect(() => {
    if (calm || !inView || !visible) return;
    let raf = 0;
    let avant = performance.now();
    const tick = (now: number) => {
      const dt = (now - avant) / 1000;
      avant = now;
      placer((position.current + (dt * BPM) / 60) % TEMPS);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible, retenus]);

  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  return (
    <div
      ref={carte}
      className="relative overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] p-4 sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -left-20 top-0 h-56 w-72 rounded-full opacity-30 blur-3xl"
        style={{ background: accent }}
      />

      {/* La boucle : souffles, coups, tête de lecture */}
      <div className="relative overflow-hidden rounded-2xl border border-cream/10" style={{ background }}>
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-44 w-full sm:h-56">
          <defs>
            <linearGradient id={`${id}-s`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={accent} stopOpacity="0.15" />
              <stop offset="1" stopColor={accent2} stopOpacity="1" />
            </linearGradient>
            <clipPath id={`${id}-joue`}>
              <rect ref={joue} x="0" y="0" width={position.current * PX} height={H} />
            </clipPath>
          </defs>

          {/* Grille : mesures et temps */}
          {Array.from({ length: TEMPS * 4 }, (_, k) => (
            <line
              key={k}
              x1={(k * PX) / 4}
              y1="0"
              x2={(k * PX) / 4}
              y2={H}
              stroke="rgba(245,232,207,1)"
              strokeOpacity={k % 16 === 0 ? 0.22 : k % 4 === 0 ? 0.1 : 0.035}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <line x1="0" y1={MID} x2={W} y2={MID} stroke="rgba(245,232,207,0.08)" vectorEffect="non-scaling-stroke" />

          {/* Souffles : en sourdine, puis allumés jusqu'à la tête de lecture */}
          <g opacity="0.35">
            {souffles.map((d, k) => (
              <path key={k} d={d} fill={`url(#${id}-s)`} />
            ))}
          </g>
          <g clipPath={`url(#${id}-joue)`}>
            {souffles.map((d, k) => (
              <path key={k} d={d} fill={`url(#${id}-s)`} />
            ))}
          </g>

          {/* Coups secs */}
          {COUPS.map((c) => (
            <path
              key={c.t}
              d={coup(c.t * PX, c.force, c.caisse)}
              fill="none"
              stroke="#F5E8CF"
              strokeOpacity={retenus.includes(c) ? 0.95 : 0.4}
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {/* Flash à l'arrivée du souffle */}
          {retenus.map((c, k) => (
            <circle
              key={c.t}
              ref={(el) => {
                flashs.current[k] = el;
              }}
              cx={c.t * PX}
              cy={MID}
              r="8"
              fill="none"
              stroke={accent2}
              strokeWidth="3"
              opacity="0"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          <line
            ref={tete}
            x1={position.current * PX}
            y1="0"
            x2={position.current * PX}
            y2={H}
            stroke="#F5E8CF"
            strokeOpacity="0.85"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Repères de mesures */}
        <div className="pointer-events-none absolute inset-x-0 top-1.5 flex font-mono text-[10px] text-cream/40">
          <span className="w-1/2 pl-2">1</span>
          <span className="w-1/2 pl-2">2</span>
        </div>

        {mascotte && (
          <div className="pointer-events-none absolute bottom-1 right-2 w-14 sm:w-20">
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

      {/* Réglages */}
      <div className="relative mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
        <Groupe titre={tx.swell}>
          {SWELLS.map((s, k) => (
            <Puce key={s.label} actif={k === swell} onClick={() => setSwell(k)} accent={accent} accent2={accent2}>
              {s.label}
            </Puce>
          ))}
        </Groupe>
        <Groupe titre={tx.hits}>
          {HITS.map((h, k) => (
            <Puce key={h.label} actif={k === hits} onClick={() => setHits(k)} accent={accent} accent2={accent2}>
              {h.label}
            </Puce>
          ))}
        </Groupe>
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/45">{tx.amount}</p>
          <Curseur valeur={amount} onChange={setAmount} label={tx.amountLabel} accent={accent} accent2={accent2} />
        </div>
      </div>

      <p className="relative mt-4 text-xs text-cream/50">{tx.hint}</p>
    </div>
  );
}

function Groupe({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/45">{titre}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Puce({
  actif,
  onClick,
  accent,
  accent2,
  children,
}: {
  actif: boolean;
  onClick: () => void;
  accent: string;
  accent2: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={actif}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
        actif ? 'border-transparent text-night' : 'border-cream/15 text-cream/70 hover:border-cream/35 hover:text-cream'
      }`}
      style={actif ? { background: `linear-gradient(90deg, ${accent}, ${accent2})` } : undefined}
    >
      {children}
    </button>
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
    <div className="flex items-center gap-3">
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
