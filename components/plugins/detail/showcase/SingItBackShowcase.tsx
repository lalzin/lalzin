'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Sing It Back : une foule qui reprend ta voix. Vue de dessus : ta voix au
 * centre, devant ; la foule s'ajoute et s'écarte dans la stéréo quand on
 * monte CROWD. Règles du plugin (sing_it_back/Source) :
 *  - voix audibles = VOICES × CROWD^0,8, la dernière entre en fondu ;
 *  - largeur stéréo = smoothstep(0,2 ; 1 ; CROWD) ;
 *  - VOICES : 4, 8 ou 12 ; RESPONSE : ensemble, 1/2 mesure ou 1 mesure plus tard ;
 *  - 7 styles de foule.
 * Chaque voix a son petit retard et son vibrato : elles ne s'allument pas
 * toutes en même temps. La disposition par style n'est qu'une illustration.
 */

const MAX = 12;
const TEMPS = 8; // boucle de deux mesures
const BPM = 100;
const VW = 800;
const VH = 330;

/** Ta phrase : trois syllabes au début de la première mesure (en temps). */
const PHRASE: [number, number][] = [
  [0, 0.45],
  [0.55, 1.05],
  [1.2, 1.95],
];

type Style = 'club' | 'gospel' | 'stadium' | 'choir' | 'kids' | 'giants' | 'robots';
const STYLES: { id: Style; fr: string; en: string }[] = [
  { id: 'club', fr: 'Club', en: 'Club' },
  { id: 'gospel', fr: 'Gospel', en: 'Gospel' },
  { id: 'stadium', fr: 'Stade', en: 'Stadium' },
  { id: 'choir', fr: 'Chorale', en: 'Choir' },
  { id: 'kids', fr: 'Enfants', en: 'Kids' },
  { id: 'giants', fr: 'Géants', en: 'Giants' },
  { id: 'robots', fr: 'Robots', en: 'Robots' },
];

const REPONSES = [
  { temps: 0, fr: 'Ensemble', en: 'Together' },
  { temps: 2, fr: '1/2 mesure', en: '1/2 bar' },
  { temps: 4, fr: '1 mesure', en: '1 bar' },
];

const TXT = {
  fr: {
    crowd: 'Crowd',
    voices: 'Voices',
    style: 'Style',
    response: 'Réponse',
    toi: 'Ta voix',
    foule: 'La foule',
    compte: (n: number, max: number) => `${n} voix sur ${max}`,
    hint: 'Chaque voix garde ton ton et ta gamme, avec son léger décalage, son vibrato et sa place dans la stéréo.',
  },
  en: {
    crowd: 'Crowd',
    voices: 'Voices',
    style: 'Style',
    response: 'Response',
    toi: 'Your voice',
    foule: 'The crowd',
    compte: (n: number, max: number) => `${n} of ${max} voices`,
    hint: 'Each voice keeps your key and scale, with its own slight delay, vibrato and place in the stereo field.',
  },
};

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Les douze voix : place stéréo (les premières déjà écartées), retard, vibrato. */
const VOIX = Array.from({ length: MAX }, (_, k) => {
  const rang = Math.floor(k / 2);
  const cote = k % 2 ? 1 : -1;
  const pan = cote * (0.2 + 0.8 * ((rang + 0.5) / 6)) * (rang % 2 ? 0.86 : 1);
  return {
    pan,
    retard: ((k * 37) % 11) / 11 * 0.14, // en temps
    vib: 4.8 + ((k * 53) % 13) / 13 * 1.4, // Hz, comme dans le plugin (4,8 à 6,2)
    rangee: k % 3,
  };
});

/** Position et taille d'une voix selon le style (illustration). */
function placer(style: Style, k: number, largeur: number) {
  const v = VOIX[k];
  const ecart = 0.25 + 0.75 * largeur;
  let pan = v.pan;
  let y = 90 + v.rangee * 52;
  let taille = 1;
  switch (style) {
    case 'club':
      pan *= 0.6;
      y = 120 + v.rangee * 34;
      break;
    case 'gospel':
      y = 205 - 120 * Math.cos((pan * Math.PI) / 2.4);
      break;
    case 'stadium':
      y = 55 + v.rangee * 42;
      taille = 0.8;
      break;
    case 'choir': {
      const rang = k < 6 ? 0 : 1;
      const i = k < 6 ? k : k - 6;
      pan = (i % 2 ? 1 : -1) * ((Math.floor(i / 2) + 0.5) / 3);
      y = 95 + rang * 60;
      break;
    }
    case 'kids':
      taille = 0.7;
      y = 120 + v.rangee * 40;
      break;
    case 'giants':
      taille = 1.4;
      y = 80 + v.rangee * 58;
      break;
    case 'robots':
      y = 90 + v.rangee * 52;
      break;
  }
  return { x: VW / 2 + pan * ecart * 330, y, taille };
}

export default function SingItBackShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2, background } = plugin.colors;
  const id = 'gk-sib';

  const [crowd, setCrowd] = useState(0.7);
  const [voicesMax, setVoicesMax] = useState(8);
  const [style, setStyle] = useState<Style>('club');
  const [reponse, setReponse] = useState(0);

  const carte = useRef<HTMLDivElement>(null);
  const inView = useInView(carte, { amount: 0.25 });
  const tetes = useRef<(SVGGElement | null)[]>([]);
  const lumiereToi = useRef<SVGCircleElement>(null);
  const tete = useRef<SVGLineElement>(null);
  const position = useRef(0.6);

  const audibles = voicesMax * Math.pow(crowd, 0.8);
  const largeur = sstep(0.2, 1, crowd);
  const decalage = REPONSES[reponse].temps;
  const places = useMemo(
    () => VOIX.map((_, k) => placer(style, k, largeur)),
    [style, largeur],
  );
  const etat = useRef({ audibles, decalage, places });
  etat.current = { audibles, decalage, places };

  const chante = (t: number) => PHRASE.some(([a, b]) => t >= a && t < b);

  const dessiner = (t: number) => {
    const { audibles: n, decalage: dec, places: p } = etat.current;
    if (lumiereToi.current) lumiereToi.current.setAttribute('opacity', chante(t) ? '0.9' : '0.15');
    tete.current?.setAttribute('x1', String((t / TEMPS) * VW));
    tete.current?.setAttribute('x2', String((t / TEMPS) * VW));
    tetes.current.forEach((g, k) => {
      if (!g) return;
      const presence = Math.min(1, Math.max(0, n - k));
      const tk = (t - dec - VOIX[k].retard + TEMPS * 2) % TEMPS;
      const actif = presence > 0 && chante(tk);
      const vib = actif ? Math.sin(t * (60 / BPM) * VOIX[k].vib * Math.PI * 2) * 2.5 : 0;
      const echelle = p[k].taille * (actif ? 1.12 : 1);
      g.setAttribute('transform', `translate(${p[k].x.toFixed(1)} ${(p[k].y + vib).toFixed(1)}) scale(${echelle.toFixed(3)})`);
      g.setAttribute('opacity', (presence * (actif ? 1 : 0.38)).toFixed(3));
      g.dataset.actif = actif ? '1' : '0';
      const halo = g.firstElementChild as SVGElement | null;
      if (halo) halo.setAttribute('opacity', actif ? '0.55' : '0');
    });
  };

  useEffect(() => {
    dessiner(position.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audibles, decalage, places]);

  useEffect(() => {
    if (calm || !inView || !visible) return;
    let raf = 0;
    let avant = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - avant) / 1000);
      avant = now;
      position.current = (position.current + (dt * BPM) / 60) % TEMPS;
      dessiner(position.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');
  const robot = style === 'robots';

  return (
    <div ref={carte} className="relative overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] p-4 sm:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-56 w-[28rem] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{ background: accent }}
      />

      {/* La scène, vue de dessus */}
      <div
        className="relative overflow-hidden rounded-2xl border border-cream/10"
        style={{ background: `radial-gradient(70% 80% at 50% 100%, ${accent}26, transparent 70%), radial-gradient(50% 60% at 50% 0%, ${accent2}14, transparent 70%), #160a13` }}
      >
        <svg aria-hidden viewBox={`0 0 ${VW} ${VH}`} className="block h-auto w-full">
          <defs>
            <radialGradient id={`${id}-h`} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor={accent2} stopOpacity="0.9" />
              <stop offset="1" stopColor={accent2} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${id}-c`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={accent} />
              <stop offset="1" stopColor={accent2} />
            </linearGradient>
          </defs>

          {/* Champ stéréo */}
          <path
            d={`M${VW / 2} ${VH - 40} L40 20 M${VW / 2} ${VH - 40} L${VW - 40} 20`}
            stroke="rgba(245,232,207,0.08)"
            strokeDasharray="4 8"
          />
          <text x="22" y="30" fontSize="16" fontWeight="700" fill="rgba(245,232,207,0.35)">
            L
          </text>
          <text x={VW - 34} y="30" fontSize="16" fontWeight="700" fill="rgba(245,232,207,0.35)">
            R
          </text>

          {/* La foule */}
          {VOIX.map((_, k) => (
            <g
              key={k}
              ref={(el) => {
                tetes.current[k] = el;
              }}
              transform={`translate(${places[k].x} ${places[k].y})`}
              opacity="0"
            >
              <circle r="30" fill={`url(#${id}-h)`} opacity="0" />
              {/* épaules */}
              <path d="M-16 22 Q0 6 16 22 Z" fill="rgba(245,232,207,0.55)" />
              {robot ? (
                <rect x="-11" y="-12" width="22" height="22" rx="4" fill={`url(#${id}-c)`} />
              ) : (
                <circle r="11" fill={`url(#${id}-c)`} />
              )}
            </g>
          ))}

          {/* Toi, devant, au centre */}
          <circle ref={lumiereToi} cx={VW / 2} cy={VH - 52} r="58" fill={`url(#${id}-h)`} opacity="0.15" />
        </svg>

        {mascotte && (
          <div className="pointer-events-none absolute bottom-0 left-1/2 w-[13%] min-w-[3.5rem] -translate-x-1/2">
            <Image
              src={pluginImage(plugin.slug, 'mascot.webp')}
              alt=""
              width={mW}
              height={mH}
              sizes="100px"
              className="h-auto w-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.5)]"
            />
          </div>
        )}
        <span className="absolute right-3 top-2.5 font-mono text-[11px] font-bold tabular-nums text-cream/70">
          {tx.compte(Math.ceil(audibles - 0.05), voicesMax)}
        </span>
      </div>

      {/* Ta phrase et la réponse de la foule */}
      <div className="relative mt-3 overflow-hidden rounded-xl border border-cream/10 bg-cream/[0.03]">
        <svg aria-hidden viewBox={`0 0 ${VW} 64`} preserveAspectRatio="none" className="block h-14 w-full">
          {Array.from({ length: TEMPS }, (_, k) => (
            <line
              key={k}
              x1={(k * VW) / TEMPS}
              y1="0"
              x2={(k * VW) / TEMPS}
              y2="64"
              stroke="rgba(245,232,207,1)"
              strokeOpacity={k % 4 === 0 ? 0.2 : 0.06}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {PHRASE.map(([a, b]) => (
            <rect key={a} x={(a / TEMPS) * VW} y="8" width={((b - a) / TEMPS) * VW} height="18" rx="5" fill="rgba(245,232,207,0.55)" />
          ))}
          {crowd > 0.01 &&
            PHRASE.map(([a, b]) => (
              <rect
                key={a}
                x={(((a + decalage) % TEMPS) / TEMPS) * VW}
                y="38"
                width={((b - a) / TEMPS) * VW}
                height="18"
                rx="5"
                fill={accent}
                opacity={0.35 + 0.65 * crowd}
              />
            ))}
          <line ref={tete} x1="0" y1="0" x2="0" y2="64" stroke="#F5E8CF" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="pointer-events-none absolute right-2 top-1 text-[10px] font-semibold text-cream/45">{tx.toi}</span>
        <span className="pointer-events-none absolute bottom-1 right-2 text-[10px] font-semibold" style={{ color: accent }}>
          {tx.foule}
        </span>
      </div>

      {/* Réglages */}
      <div className="relative mt-5 grid gap-5 md:grid-cols-2">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/45">{tx.crowd}</p>
          <Curseur valeur={crowd} onChange={setCrowd} label={tx.crowd} accent={accent} accent2={accent2} />
          <div className="mt-4 grid grid-cols-2 gap-4">
            <Groupe titre={tx.voices}>
              {[4, 8, 12].map((n) => (
                <Puce key={n} actif={n === voicesMax} onClick={() => setVoicesMax(n)} accent={accent} accent2={accent2}>
                  {n}
                </Puce>
              ))}
            </Groupe>
            <Groupe titre={tx.response}>
              {REPONSES.map((r, k) => (
                <Puce key={r.en} actif={k === reponse} onClick={() => setReponse(k)} accent={accent} accent2={accent2}>
                  {r[lang] ?? r.fr}
                </Puce>
              ))}
            </Groupe>
          </div>
        </div>
        <Groupe titre={tx.style}>
          {STYLES.map((s) => (
            <Puce key={s.id} actif={s.id === style} onClick={() => setStyle(s.id)} accent={accent} accent2={accent2}>
              {s[lang] ?? s.fr}
            </Puce>
          ))}
        </Groupe>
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
      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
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
