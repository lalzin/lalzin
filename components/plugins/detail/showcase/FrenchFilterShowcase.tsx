'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import { valueLabel } from '../knobs';
import type { ShowcaseProps } from '.';

/**
 * French Filter : un analyseur de spectre qui bouge comme de la musique
 * (kick dans le grave, charleston dans l'aigu), avec la courbe du filtre
 * posée dessus. Le knob est bipolaire : à gauche le passe-bas descend, au
 * centre le son est intact, à droite le passe-haut monte.
 *
 * Les quatre presets montrés reprennent les vraies valeurs de leurs fichiers
 * (gk-release/plugins/french_filter/Presets/*.json) : pente 12 ou 24 dB,
 * fréquence d'arrivée de chaque côté, résonance (qMax), pump déclenché par
 * le kick (depthDb, releaseBeats), phaser (maxMix, bars, minHz, maxHz),
 * room (mix). Chaque côté a sa personnalité : les « tags » du preset.
 */

type Cote = {
  pente: 12 | 24;
  finHz: number;
  courbe: number;
  qMax: number;
  pumpDb: number;
  pumpTemps: number;
  phaser: number;
  phaserMesures: number;
  phMin: number;
  phMax: number;
  room: number;
  tags: string[];
};
type Preset = { nom: string; bas: Cote; haut: Cote };

const sans = { pumpDb: 0, pumpTemps: 0.5, phaser: 0, phaserMesures: 2, phMin: 250, phMax: 2500, room: 0 };

const PRESETS: Preset[] = [
  {
    nom: 'Filtered Disco',
    bas: { ...sans, pente: 24, finHz: 180, courbe: 1, qMax: 4.5, pumpDb: 2.5, pumpTemps: 0.5, phaser: 0.35, tags: ['growl', 'pump', 'phaser'] },
    haut: { ...sans, pente: 24, finHz: 900, courbe: 1.1, qMax: 3.5, phaser: 0.3, phMin: 400, phMax: 4000, tags: ['growl', 'phaser'] },
  },
  {
    nom: 'Hard Pump',
    bas: { ...sans, pente: 24, finHz: 200, courbe: 1, qMax: 2.5, pumpDb: 10, pumpTemps: 0.25, tags: ['pump', 'hard'] },
    haut: { ...sans, pente: 24, finHz: 800, courbe: 1, qMax: 2, pumpDb: 9, pumpTemps: 0.25, tags: ['pump', 'hard'] },
  },
  {
    nom: 'Stereo Swirl',
    bas: { ...sans, pente: 12, finHz: 600, courbe: 0.8, qMax: 1.5, phaser: 0.8, phaserMesures: 8, phMin: 150, phMax: 4000, tags: ['swirl', 'wide'] },
    haut: { ...sans, pente: 12, finHz: 800, courbe: 1, qMax: 1.5, phaser: 0.8, phaserMesures: 8, phMin: 300, phMax: 6000, tags: ['swirl', 'wide'] },
  },
  {
    nom: 'Dub Wash',
    bas: { ...sans, pente: 12, finHz: 300, courbe: 0.9, qMax: 2, room: 0.8, phaser: 0.3, phaserMesures: 8, phMin: 200, phMax: 1800, tags: ['dub', 'wash'] },
    haut: { ...sans, pente: 12, finHz: 2000, courbe: 1, qMax: 3, room: 0.9, tags: ['dub', 'air'] },
  },
];

const TXT = {
  fr: {
    centre: 'Centre',
    lp: 'Passe-bas',
    hp: 'Passe-haut',
    knob: 'Knob de French Filter',
    hint: 'Glisse sur le spectre ou le curseur · choisis un preset',
    presets: 'Presets',
    reset: 'Recentrer',
  },
  en: {
    centre: 'Centre',
    lp: 'Low-pass',
    hp: 'High-pass',
    knob: 'French Filter knob',
    hint: 'Drag across the spectrum or the slider · pick a preset',
    presets: 'Presets',
    reset: 'Centre',
  },
};

/* ── Géométrie ─────────────────────────────────────────────────── */
const W = 1000;
const H = 260;
const BARRES = 56;
const F0 = 20;
const DECADES = 3; // 20 Hz → 20 kHz
const BPM = 124;
const xDe = (f: number) => (Math.log10(f / F0) / DECADES) * W;
const fDe = (x: number) => F0 * Math.pow(10, (x / W) * DECADES);
const FREQS = Array.from({ length: BARRES }, (_, i) => fDe(((i + 0.5) / BARRES) * W));
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Réglage du filtre pour une valeur de knob v (0..1) et un preset. */
function reglage(p: Preset, v: number) {
  const b = v * 2 - 1;
  const a = Math.abs(b);
  if (a < 0.015) return { mode: 0 as const, fc: 0, a: 0, cote: null };
  const cote = b < 0 ? p.bas : p.haut;
  const t = Math.pow(a, cote.courbe);
  // Passe-bas : de 20 kHz vers finHz ; passe-haut : de 20 Hz vers finHz.
  const fc = b < 0 ? 20000 * Math.pow(cote.finHz / 20000, t) : 20 * Math.pow(cote.finHz / 20, t);
  return { mode: (b < 0 ? -1 : 1) as -1 | 1, fc, a, cote };
}

/** Réponse du filtre (dB) : pente, et une bosse de résonance qui monte puis se retire. */
function reponse(f: number, r: ReturnType<typeof reglage>): number {
  if (!r.cote) return 0;
  const n = r.cote.pente / 6;
  const rapport = r.mode < 0 ? f / r.fc : r.fc / f;
  const pente = -10 * Math.log10(1 + Math.pow(rapport, 2 * n));
  const resDb = 2.4 * r.cote.qMax * Math.sin(Math.PI * clamp(r.a * 1.15));
  const d = Math.log2(f / r.fc);
  return pente + resDb * Math.exp(-(d * d) / (2 * 0.16 * 0.16));
}

function formatHz(f: number, lang: 'fr' | 'en') {
  const s = f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)} kHz` : `${Math.round(f)} Hz`;
  return lang === 'fr' ? s.replace('.', ',') : s;
}

export default function FrenchFilterShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2, background } = plugin.colors;
  const [preset, setPreset] = useState(0);
  const presetRef = useRef(0);
  presetRef.current = preset;

  const zone = useRef<HTMLDivElement>(null);
  const inView = useInView(zone, { amount: 0.25 });
  const barres = useRef<(SVGRectElement | null)[]>([]);
  const fantomes = useRef<(SVGRectElement | null)[]>([]);
  const courbe = useRef<SVGPathElement>(null);
  const aire = useRef<SVGPathElement>(null);
  const repere = useRef<SVGLineElement>(null);
  const pouce = useRef<HTMLDivElement>(null);
  const curseur = useRef<HTMLDivElement>(null);
  const lecture = useRef<HTMLSpanElement>(null);
  const hz = useRef<HTMLSpanElement>(null);
  const tags = useRef<HTMLSpanElement>(null);
  const mascotte = useRef<HTMLDivElement>(null);

  const valeur = useRef(0.5);
  const touche = useRef(false);
  const memoire = useRef<number[]>(Array(BARRES).fill(0));
  const id = 'gk-ff-show';

  /** Dessine une image : spectre filtré (t en secondes) et courbe. */
  const dessiner = (t: number) => {
    const p = PRESETS[presetRef.current];
    const v = valeur.current;
    const r = reglage(p, v);
    const cote = r.cote;
    const temps = (t * BPM) / 60; // en temps (noires)
    const phase = temps % 1;
    const pump = cote && cote.pumpDb ? cote.pumpDb * r.a * Math.max(0, 1 - phase / cote.pumpTemps) : 0;
    const room = cote && cote.room ? cote.room * clamp((r.a - 0.1) / 0.9) : 0;
    const bw = W / BARRES;

    for (let i = 0; i < BARRES; i++) {
      const f = FREQS[i];
      // La musique : pente douce, kick dans le grave, charleston dans l'aigu, médium qui ondule.
      let db = -16 - 3.2 * Math.max(0, Math.log2(f / 150));
      if (f < 130) db += 13 * Math.exp(-phase / 0.16) - (f < 32 ? 12 : 0);
      if (f > 5500) db += 9 * Math.exp(-((temps + 0.5) % 1) / 0.09);
      db += 4.5 * Math.sin(t * 2.1 + i * 1.7) * Math.sin(t * 0.83 + i * 0.37);
      // Phaser : deux creux qui balayent le spectre, sur `phaserMesures` mesures.
      if (cote && cote.phaser > 0) {
        const periode = cote.phaserMesures * 4;
        const u = 0.5 - 0.5 * Math.cos((2 * Math.PI * temps) / periode);
        const fn = cote.phMin * Math.pow(cote.phMax / cote.phMin, u);
        for (const k of [1, 3]) {
          const d = Math.log2(f / (fn * k));
          db -= 20 * cote.phaser * r.a * Math.exp(-(d * d) / (2 * 0.22 * 0.22));
        }
      }
      const hFiltre = reponse(f, r);
      db += hFiltre - pump;
      const h = clamp((db + 54) / 54);
      const rect = barres.current[i];
      if (rect) {
        rect.setAttribute('y', (H - h * H).toFixed(1));
        rect.setAttribute('height', (h * H).toFixed(1));
        rect.setAttribute('fill-opacity', (0.22 + 0.78 * clamp((hFiltre + 24) / 24)).toFixed(2));
      }
      // Room : une traîne qui retombe lentement derrière les barres.
      const m = Math.max(memoire.current[i] * (room ? 0.985 - 0.02 * (1 - room) : 0), h);
      memoire.current[i] = room ? m : 0;
      const g = fantomes.current[i];
      if (g) {
        const hg = room ? m : 0;
        g.setAttribute('y', (H - hg * H).toFixed(1));
        g.setAttribute('height', (hg * H).toFixed(1));
        g.setAttribute('x', (i * bw + 1).toFixed(1));
      }
    }

    // Courbe du filtre : 0 dB au quart de la hauteur.
    let d = '';
    for (let x = 0; x <= W; x += 5) {
      const y = clamp(H * 0.28 - reponse(fDe(x), r) * (H / 52), 4, H);
      d += `${d ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
    }
    courbe.current?.setAttribute('d', d);
    aire.current?.setAttribute('d', `${d}L${W} ${H}L0 ${H}Z`);
    if (repere.current) {
      const x = r.cote ? xDe(r.fc) : -10;
      repere.current.setAttribute('x1', x.toFixed(1));
      repere.current.setAttribute('x2', x.toFixed(1));
    }
  };

  /** La valeur du knob a changé : curseur, lecture, mascotte. */
  const afficher = () => {
    const v = valeur.current;
    const r = reglage(PRESETS[presetRef.current], v);
    if (pouce.current) pouce.current.style.left = `${(v * 100).toFixed(2)}%`;
    const texte = valueLabel(v, true, tx.centre);
    if (lecture.current) lecture.current.textContent = texte;
    if (hz.current) hz.current.textContent = r.cote ? `${r.mode < 0 ? tx.lp : tx.hp} · ${formatHz(r.fc, lang)}` : '20 Hz – 20 kHz';
    if (tags.current) tags.current.textContent = r.cote ? r.cote.tags.join(' · ') : '';
    const c = curseur.current;
    if (c) {
      c.setAttribute('aria-valuenow', String(Math.round(v * 100)));
      c.setAttribute('aria-valuetext', texte);
    }
    const m = mascotte.current;
    if (m) m.style.transform = `scale(${(0.9 + 0.2 * Math.abs(v * 2 - 1)).toFixed(3)}) rotate(${((v - 0.5) * 14).toFixed(2)}deg)`;
  };

  const regler = (v: number) => {
    valeur.current = clamp(v);
    afficher();
  };

  // Changement de preset ou de langue : on redessine tout de suite.
  useEffect(() => {
    afficher();
    dessiner(performance.now() / 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, lang]);

  // Boucle d'animation, seulement visible ; en version calme, une image fixe.
  useEffect(() => {
    if (calm || !inView || !visible) {
      dessiner(1.3);
      return;
    }
    let raf = 0;
    const debut = performance.now();
    const tick = (now: number) => {
      const t = (now - debut) / 1000;
      if (!touche.current) {
        valeur.current = 0.5 + 0.46 * Math.sin((2 * Math.PI * t) / 14 - Math.PI / 2);
        afficher();
      }
      dessiner(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  /* ── Manipulation : glisser sur le spectre ou sur le curseur ──── */
  const depart = useRef<{ x: number; v: number; w: number } | null>(null);
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    touche.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    depart.current = { x: e.clientX, v: valeur.current, w: e.currentTarget.getBoundingClientRect().width || 1 };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = depart.current;
    if (d) regler(d.v + ((e.clientX - d.x) / d.w) * 1.1);
  };
  const up = () => {
    depart.current = null;
  };
  // Le curseur du bas : la position du doigt donne directement la valeur.
  const piste = useRef<HTMLDivElement>(null);
  const surPiste = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = piste.current?.getBoundingClientRect();
    if (!r) return;
    regler((e.clientX - r.left) / r.width);
  };
  const downPiste = (e: React.PointerEvent<HTMLDivElement>) => {
    touche.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    surPiste(e);
  };
  const movePiste = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) surPiste(e);
  };
  const key = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const pas: Record<string, number> = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, PageUp: 0.1, PageDown: -0.1 };
    let v: number | null = null;
    if (e.key in pas) v = valeur.current + pas[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 1;
    if (v === null) return;
    e.preventDefault();
    touche.current = true;
    regler(v);
  };

  const mascotteOk = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');
  const bw = W / BARRES;
  const reperes = [50, 100, 500, 1000, 5000, 10000];

  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
      {/* Lecture */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-cream/10 px-5 py-3">
        <span ref={lecture} className="min-w-[6.5rem] font-mono text-2xl font-bold tabular-nums" style={{ color: accent }}>
          {tx.centre}
        </span>
        <span ref={hz} className="font-mono text-xs text-cream/60" />
        <span ref={tags} className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/40" />
        {mascotteOk && (
          <div className="pointer-events-none ml-auto hidden w-12 sm:block">
            <div ref={mascotte} className="origin-bottom transition-transform duration-150 ease-out">
              <Image src={pluginImage(plugin.slug, 'mascot.webp')} alt="" width={mW} height={mH} sizes="48px" className="h-auto w-full" />
            </div>
          </div>
        )}
      </div>

      {/* Spectre et courbe */}
      <div
        ref={zone}
        className="relative h-56 cursor-ew-resize touch-pan-y select-none sm:h-64"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={() => regler(0.5)}
      >
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id={`${id}-b`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor={accent} />
              <stop offset="1" stopColor={accent2} />
            </linearGradient>
            <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={accent2} stopOpacity="0.18" />
              <stop offset="1" stopColor={accent2} stopOpacity="0" />
            </linearGradient>
          </defs>
          {reperes.map((f) => (
            <line key={f} x1={xDe(f)} x2={xDe(f)} y1="0" y2={H} stroke="rgba(245,232,207,0.06)" vectorEffect="non-scaling-stroke" />
          ))}
          {FREQS.map((_, i) => (
            <rect
              key={`g${i}`}
              ref={(el) => {
                fantomes.current[i] = el;
              }}
              x={i * bw + 1}
              width={bw - 2}
              y={H}
              height="0"
              rx="2"
              fill={background}
              stroke={accent2}
              strokeOpacity="0.35"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {FREQS.map((_, i) => (
            <rect
              key={i}
              ref={(el) => {
                barres.current[i] = el;
              }}
              x={i * bw + 1.5}
              width={bw - 3}
              y={H}
              height="0"
              rx="2"
              fill={`url(#${id}-b)`}
            />
          ))}
          <path ref={aire} fill={`url(#${id}-a)`} />
          <line ref={repere} y1="0" y2={H} stroke={accent2} strokeDasharray="3 5" strokeOpacity="0.6" vectorEffect="non-scaling-stroke" />
          <path ref={courbe} fill="none" stroke="#F5E8CF" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="pointer-events-none absolute inset-x-3 bottom-1.5 flex justify-between font-mono text-[10px] text-cream/35">
          <span>20 Hz</span>
          <span>1 kHz</span>
          <span>20 kHz</span>
        </div>
      </div>

      {/* Curseur bipolaire LP · Centre · HP */}
      <div className="border-t border-cream/10 px-5 pb-4 pt-4">
        <div className="mb-2 flex justify-between text-[11px] font-bold uppercase tracking-[0.2em] text-cream/45">
          <span>LP</span>
          <button type="button" onClick={() => { touche.current = true; regler(0.5); }} className="uppercase tracking-[0.2em] hover:text-cream">
            {tx.centre}
          </button>
          <span>HP</span>
        </div>
        <div
          ref={piste}
          className="relative h-8 cursor-pointer touch-pan-y"
          onPointerDown={downPiste}
          onPointerMove={movePiste}
        >
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-cream/10" />
          <div className="absolute left-1/2 top-1/2 h-4 w-px -translate-y-1/2 bg-cream/30" />
          <div
            ref={curseur}
            role="slider"
            tabIndex={0}
            aria-label={tx.knob}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={50}
            aria-valuetext={tx.centre}
            onKeyDown={key}
            className="absolute inset-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <div
              ref={pouce}
              className="absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border-2 border-night shadow-lg"
              style={{ left: '50%', background: `linear-gradient(135deg, ${accent}, ${accent2})`, boxShadow: `0 0 14px ${accent}` }}
            />
          </div>
        </div>

        {/* Presets réels, chacun avec ses deux côtés */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-cream/40">{tx.presets}</span>
          {PRESETS.map((p, i) => (
            <button
              key={p.nom}
              type="button"
              aria-pressed={preset === i}
              onClick={() => setPreset(i)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                preset === i ? 'text-night' : 'border-cream/15 text-cream/70 hover:text-cream'
              }`}
              style={preset === i ? { background: `linear-gradient(90deg, ${accent}, ${accent2})`, borderColor: 'transparent' } : undefined}
            >
              {p.nom}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-cream/45">{tx.hint}</p>
      </div>
    </div>
  );
}
