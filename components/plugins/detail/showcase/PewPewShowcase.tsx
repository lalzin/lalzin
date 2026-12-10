'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Pew Pew : chaque note tire un « pew », dessiné sur un graphe hauteur /
 * temps. Le calcul reprend celui du plugin (PewPewDsp.cpp, PewVoice::start
 * et render) :
 *  - la profondeur du glissé = knob × (UP ? −1 : 1) (vélocité pleine) ;
 *  - départ à +sweepOct × profondeur, arrivée à endOct × profondeur
 *    (en octaves autour de la note) ;
 *  - glissé exponentiel en Hz (constante pitchTauMs) ou linéaire en octaves
 *    (« glide": "linear" : la profondeur est atteinte à glideMs, puis le
 *    glissé continue au même rythme) ;
 *  - WOBBLE : vibrato de ±1,5 × wobble demi-tons à 5 + 4 × wobble Hz,
 *    qui s'installe en 80 ms ;
 *  - amplitude : tenue holdMs puis décroissance decayMs, toutes deux
 *    doublées par LONG ;
 *  - note 60 = baseHz, une octave de clavier = une octave (KEY TRACK à 1).
 * Les six presets montrés sont les vrais (Presets/*.json). Rien n'est joué :
 * c'est une image du son, montrée au ralenti.
 */

type Preset = {
  name: string;
  baseHz: number;
  sweepOct: number;
  endOct: number;
  /** Glissé linéaire : durée (ms) pour atteindre la profondeur. */
  glideMs?: number;
  /** Glissé exponentiel : constante de temps (ms). */
  tauMs?: number;
  holdMs: number;
  decayMs: number;
  wobble?: number;
};

const PRESETS: Preset[] = [
  { name: 'Laser Pew', baseHz: 261.6, sweepOct: 0, endOct: -0.48, glideMs: 120, holdMs: 35, decayMs: 110 },
  { name: 'Disco Tom', baseHz: 130.8, sweepOct: 1.2, endOct: -0.4, tauMs: 35, holdMs: 15, decayMs: 340 },
  { name: 'Syndrum 76', baseHz: 293.7, sweepOct: 2, endOct: -1, tauMs: 28, holdMs: 0, decayMs: 140 },
  { name: 'Robo Zap', baseHz: 110, sweepOct: 0.4, endOct: -1.5, glideMs: 220, holdMs: 50, decayMs: 200 },
  { name: 'Deep Drop', baseHz: 65.4, sweepOct: 0, endOct: -1.4, glideMs: 320, holdMs: 60, decayMs: 900 },
  { name: 'UFO Wobble', baseHz: 330, sweepOct: 0, endOct: -0.6, glideMs: 900, holdMs: 200, decayMs: 900, wobble: 0.8 },
];

/** Fenêtre du graphe : 1,2 s de son, de 20 Hz à 4 kHz (échelle log). */
const T_MAX = 1.2;
const F_MIN = 20;
const F_MAX = 4000;
/** Ralenti de l'affichage : 1 s de son dure 3 s à l'écran. */
const RALENTI = 3;
const W = 1000;
const H = 400;
const POOL = 6;

type Tir = { t0: number; note: number; preset: Preset; profondeur: number; long: boolean; slot: number };

/** Hauteur (Hz) et amplitude (0..1) d'un tir, t secondes après la note. */
function etat(tir: Tir, t: number): { f: number; env: number } {
  const p = tir.preset;
  const fBase = p.baseHz * Math.pow(2, (tir.note - 60) / 12);
  const octDep = p.sweepOct * tir.profondeur;
  const octFin = p.endOct * tir.profondeur;
  let f: number;
  if (p.glideMs) {
    f = fBase * Math.pow(2, octDep + ((octFin - octDep) * t * 1000) / p.glideMs);
  } else {
    const fS = fBase * Math.pow(2, octDep);
    const fE = fBase * Math.pow(2, octFin);
    f = fE + (fS - fE) * Math.exp((-t * 1000) / (p.tauMs ?? 35));
  }
  if (p.wobble) {
    const w = p.wobble;
    f *= Math.pow(2, (1.5 * w * Math.min(1, t / 0.08) * Math.sin(2 * Math.PI * (5 + 4 * w) * t)) / 12);
  }
  const L = tir.long ? 2 : 1;
  const tenue = (p.holdMs * L) / 1000;
  const env = t < tenue ? 1 : Math.exp(-(t - tenue) / ((p.decayMs * L) / 1000));
  return { f, env };
}

const xDe = (t: number) => (t / T_MAX) * W;
const yDe = (f: number) => {
  const c = Math.min(F_MAX, Math.max(F_MIN, f));
  return H - (Math.log(c / F_MIN) / Math.log(F_MAX / F_MIN)) * H;
};

const TXT = {
  fr: {
    amount: 'Knob',
    amountAria: 'Profondeur du pew (knob principal)',
    up: 'UP',
    upHint: 'Le glissé monte au lieu de descendre',
    long: 'LONG',
    longHint: 'Tenue et décroissance doublées',
    preset: 'Preset',
    clavier: 'Clavier : joue une note',
    note: 'Note',
    hint: 'Joue une note (souris, doigt, ou touches A à K) : chaque pew glisse comme dans le plugin, montré au ralenti.',
    flat: 'tom plat',
    fou: 'pew à fond',
  },
  en: {
    amount: 'Knob',
    amountAria: 'Pew depth (main knob)',
    up: 'UP',
    upHint: 'The glide goes up instead of down',
    long: 'LONG',
    longHint: 'Hold and decay doubled',
    preset: 'Preset',
    clavier: 'Keyboard: play a note',
    note: 'Note',
    hint: 'Play a note (mouse, finger, or keys A to K): each pew glides as in the plugin, shown in slow motion.',
    flat: 'plain tom',
    fou: 'full pew',
  },
};

const NOMS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B', 'C'];
const NOIRES = new Set([1, 3, 6, 8, 10]);
/** Touches de l'ordinateur, une par note de l'octave (rangée du milieu + rangée du haut). */
const TOUCHES = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k'];
/** Petit motif disco de la démo automatique (demi-tons au-dessus de C ; null = silence). */
const MOTIF: (number | null)[] = [0, null, 7, 4, 0, null, 12, 7, 0, null, 7, 4, 3, null, 12, 10];

export default function PewPewShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2 } = plugin.colors;
  const id = `gk-pew-${plugin.slug}`;
  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  const [amount, setAmount] = useState(0.8);
  const [up, setUp] = useState(false);
  const [long, setLong] = useState(false);
  const [preset, setPreset] = useState(0);
  const reglages = useRef({ amount, up, long, preset });
  reglages.current = { amount, up, long, preset };

  const carte = useRef<HTMLDivElement>(null);
  const inView = useInView(carte, { amount: 0.25 });
  const tirs = useRef<Tir[]>([]);
  const prochainSlot = useRef(0);
  const chemins = useRef<(SVGPathElement | null)[]>([]);
  const halos = useRef<(SVGPathElement | null)[]>([]);
  const pointes = useRef<(SVGCircleElement | null)[]>([]);
  const faisceaux = useRef<(SVGLineElement | null)[]>([]);
  const mascotteRef = useRef<HTMLDivElement>(null);
  const toucheRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dernierGeste = useRef(-1e9);
  const enMarche = useRef(false);

  /** Dessine tous les tirs à l'instant `now` (ms). */
  const dessiner = (now: number) => {
    const vivants: Tir[] = [];
    for (let s = 0; s < POOL; s++) {
      const tir = tirs.current.find((x) => x.slot === s);
      const chemin = chemins.current[s];
      const halo = halos.current[s];
      const pointe = pointes.current[s];
      const faisceau = faisceaux.current[s];
      if (!tir || !chemin || !halo || !pointe || !faisceau) {
        chemin?.setAttribute('opacity', '0');
        halo?.setAttribute('opacity', '0');
        pointe?.setAttribute('opacity', '0');
        faisceau?.setAttribute('opacity', '0');
        continue;
      }
      const t = Math.max(0, (now - tir.t0) / 1000 / RALENTI);
      const tFin = Math.min(t, T_MAX);
      let d = '';
      const pas = T_MAX / 160;
      for (let u = 0; u <= tFin + 1e-9; u += pas) {
        const e = etat(tir, u);
        if (e.env < 0.01) break;
        d += `${d ? 'L' : 'M'}${xDe(u).toFixed(1)} ${yDe(e.f).toFixed(1)}`;
      }
      const ici = etat(tir, tFin);
      const fini = ici.env < 0.01 || t >= T_MAX;
      // Une fois le son éteint, la trace s'efface en 1,5 s (temps d'écran).
      const finT = fini ? tFinDe(tir) : tFin;
      const fondu = fini ? Math.max(0, 1 - ((now - tir.t0) / 1000 / RALENTI - finT) / 0.5) : 1;
      if (fondu <= 0) continue;
      vivants.push(tir);
      chemin.setAttribute('d', d || 'M0 0');
      halo.setAttribute('d', d || 'M0 0');
      chemin.setAttribute('opacity', (0.95 * fondu).toFixed(3));
      halo.setAttribute('opacity', (0.4 * fondu).toFixed(3));
      const x = xDe(tFin);
      const y = yDe(ici.f);
      const vif = fini ? 0 : ici.env;
      pointe.setAttribute('cx', x.toFixed(1));
      pointe.setAttribute('cy', y.toFixed(1));
      pointe.setAttribute('r', (4 + 10 * vif).toFixed(1));
      pointe.setAttribute('opacity', vif.toFixed(3));
      // Le rayon laser : de l'émetteur (à gauche, à la hauteur de départ) jusqu'à la pointe.
      const y0 = yDe(etat(tir, 0).f);
      faisceau.setAttribute('y1', y0.toFixed(1));
      faisceau.setAttribute('x2', x.toFixed(1));
      faisceau.setAttribute('y2', y.toFixed(1));
      faisceau.setAttribute('opacity', (0.55 * vif).toFixed(3));
    }
    tirs.current = vivants;
    return vivants.length > 0;
  };

  /** Instant (s de son) où un tir s'éteint. */
  const tFinDe = (tir: Tir) => {
    for (let u = 0; u <= T_MAX; u += T_MAX / 160) if (etat(tir, u).env < 0.01) return u;
    return T_MAX;
  };

  // Boucle d'animation : tourne tant qu'un tir est visible.
  const relancer = () => {
    if (enMarche.current) return;
    enMarche.current = true;
    const tick = (now: number) => {
      const encore = dessiner(now);
      if (encore) requestAnimationFrame(tick);
      else enMarche.current = false;
    };
    requestAnimationFrame(tick);
  };

  /** Tire une note (demi-tons au-dessus de C = note 60). */
  const tirer = (demi: number, parGeste: boolean) => {
    if (parGeste) dernierGeste.current = performance.now();
    const r = reglages.current;
    const slot = prochainSlot.current;
    prochainSlot.current = (slot + 1) % POOL;
    tirs.current = tirs.current.filter((x) => x.slot !== slot);
    tirs.current.push({
      t0: performance.now(),
      note: 60 + demi,
      preset: PRESETS[r.preset],
      profondeur: r.amount * (r.up ? -1 : 1),
      long: r.long,
      slot,
    });
    // Tomi frappe son tambour : petit sursaut de la mascotte.
    const m = mascotteRef.current;
    if (m && !calm) {
      m.animate(
        [{ transform: 'scale(1) rotate(0deg)' }, { transform: 'scale(1.12) rotate(-6deg)' }, { transform: 'scale(1) rotate(0deg)' }],
        { duration: 260, easing: 'ease-out' },
      );
    }
    const k = toucheRefs.current[demi];
    k?.animate([{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 300 });
    relancer();
  };

  // Démo automatique : un petit motif disco quand personne ne joue.
  useEffect(() => {
    if (calm || !inView || !visible) return;
    let pas = 0;
    const iv = window.setInterval(() => {
      if (performance.now() - dernierGeste.current < 6000) return;
      const n = MOTIF[pas % MOTIF.length];
      pas++;
      if (n !== null) tirer(n, false);
    }, 520);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  // Les réglages changent : la dernière image se redessine (version calme comprise).
  useEffect(() => {
    dessiner(performance.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amount, up, long, preset]);

  const onClavier = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const i = TOUCHES.indexOf(e.key.toLowerCase());
    if (i < 0) return;
    e.preventDefault();
    tirer(i, true);
  };

  /* ── Knob (curseur horizontal) ─────────────────────────────────── */
  const piste = useRef<HTMLDivElement>(null);
  const tire = useRef(false);
  const valeurPointeur = (x: number) => {
    const r = piste.current?.getBoundingClientRect();
    if (!r || !r.width) return amount;
    return Math.min(1, Math.max(0, (x - r.left) / r.width));
  };
  const onKnobKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const pas: Record<string, number> = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 };
    let v: number | null = null;
    if (e.key in pas) v = amount + pas[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 1;
    if (v === null) return;
    e.preventDefault();
    setAmount(Math.min(1, Math.max(0, Math.round(v * 100) / 100)));
  };

  const pc = `${Math.round(amount * 100)} %`;
  const graduations = [100, 1000];

  return (
    <div ref={carte} className="overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810]">
      {/* ── La scène : graphe hauteur / temps ─────────────────────── */}
      <div className="relative h-56 sm:h-72 lg:h-80" style={{ background: `radial-gradient(80% 90% at 15% 50%, ${accent}22, transparent 70%)` }}>
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={accent2} />
              <stop offset="1" stopColor={accent} />
            </linearGradient>
            <filter id={`${id}-flou`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>
          {graduations.map((f) => (
            <line key={f} x1="0" x2={W} y1={yDe(f)} y2={yDe(f)} stroke="rgba(245,232,207,0.1)" strokeDasharray="4 8" vectorEffect="non-scaling-stroke" />
          ))}
          {[0.25, 0.5, 0.75, 1].map((s) => (
            <line key={s} x1={xDe(s)} x2={xDe(s)} y1="0" y2={H} stroke="rgba(245,232,207,0.06)" vectorEffect="non-scaling-stroke" />
          ))}
          {Array.from({ length: POOL }, (_, s) => (
            <g key={s}>
              <line
                ref={(el) => {
                  faisceaux.current[s] = el;
                }}
                x1="0"
                y1="0"
                x2="0"
                y2="0"
                stroke={accent2}
                strokeWidth="1.5"
                opacity="0"
                vectorEffect="non-scaling-stroke"
              />
              <path
                ref={(el) => {
                  halos.current[s] = el;
                }}
                fill="none"
                stroke={`url(#${id}-g)`}
                strokeWidth="9"
                filter={`url(#${id}-flou)`}
                opacity="0"
                vectorEffect="non-scaling-stroke"
              />
              <path
                ref={(el) => {
                  chemins.current[s] = el;
                }}
                fill="none"
                stroke={`url(#${id}-g)`}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                ref={(el) => {
                  pointes.current[s] = el;
                }}
                r="0"
                fill="#F5E8CF"
                opacity="0"
                style={{ filter: `drop-shadow(0 0 8px ${accent})` }}
              />
            </g>
          ))}
        </svg>
        {/* Repères des axes (en HTML : ils ne se déforment pas) */}
        {graduations.map((f) => (
          <span
            key={f}
            className="pointer-events-none absolute left-3 -translate-y-full pb-0.5 font-mono text-[10px] text-cream/40"
            style={{ top: `${(yDe(f) / H) * 100}%` }}
          >
            {f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`}
          </span>
        ))}
        {[0.25, 0.5, 0.75, 1].map((s) => (
          <span
            key={s}
            className="pointer-events-none absolute bottom-1.5 -translate-x-full pr-1 font-mono text-[10px] text-cream/35"
            style={{ left: `${(xDe(s) / W) * 100}%` }}
          >
            {lang === 'fr' ? String(s).replace('.', ',') : s}
            {' s'}
          </span>
        ))}
        {mascotte && (
          <div className="pointer-events-none absolute right-3 top-3 w-14 sm:w-20">
            <div ref={mascotteRef} className="origin-bottom">
              <Image
                src={pluginImage(plugin.slug, 'mascot.webp')}
                alt=""
                width={mW}
                height={mH}
                sizes="80px"
                className="h-auto w-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.5)]"
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Réglages ───────────────────────────────────────────────── */}
      <div className="grid gap-4 border-t border-cream/10 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="w-12 flex-none text-[11px] font-bold uppercase tracking-[0.18em] text-cream/55">{tx.amount}</span>
            <div
              ref={piste}
              role="slider"
              tabIndex={0}
              aria-label={tx.amountAria}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(amount * 100)}
              aria-valuetext={pc}
              onKeyDown={onKnobKey}
              onPointerDown={(e) => {
                tire.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                setAmount(valeurPointeur(e.clientX));
              }}
              onPointerMove={(e) => {
                if (tire.current) setAmount(valeurPointeur(e.clientX));
              }}
              onPointerUp={() => {
                tire.current = false;
              }}
              onPointerCancel={() => {
                tire.current = false;
              }}
              className="relative h-8 flex-1 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-cream/10" />
              <span
                className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full"
                style={{ width: `${amount * 100}%`, background: `linear-gradient(90deg, ${accent2}, ${accent})` }}
              />
              <span
                className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-night"
                style={{ left: `${amount * 100}%`, background: '#F5E8CF', boxShadow: `0 0 12px ${accent}` }}
              />
            </div>
            <span className="w-12 flex-none text-right font-mono text-sm font-bold tabular-nums" style={{ color: accent }}>
              {pc}
            </span>
          </div>
          <div className="flex justify-between pl-[3.75rem] pr-[3.75rem] text-[10px] uppercase tracking-[0.15em] text-cream/35">
            <span>{tx.flat}</span>
            <span>{tx.fou}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                [tx.up, tx.upHint, up, setUp],
                [tx.long, tx.longHint, long, setLong],
              ] as const
            ).map(([nom, aide, actif, poser]) => (
              <button
                key={nom}
                type="button"
                aria-pressed={actif}
                title={aide}
                onClick={() => poser(!actif)}
                className="rounded-md border px-3 py-1 font-mono text-xs font-bold tracking-wider transition-colors"
                style={
                  actif
                    ? { background: accent, borderColor: accent, color: '#160912' }
                    : { borderColor: 'rgba(245,232,207,0.18)', color: 'rgba(245,232,207,0.7)' }
                }
              >
                {nom}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-cream/10" aria-hidden />
            {PRESETS.map((p, i) => (
              <button
                key={p.name}
                type="button"
                aria-pressed={preset === i}
                onClick={() => {
                  setPreset(i);
                  reglages.current = { ...reglages.current, preset: i };
                  tirer(0, true);
                }}
                className="rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                style={
                  preset === i
                    ? { borderColor: accent, color: '#F5E8CF', background: `${accent}33` }
                    : { borderColor: 'rgba(245,232,207,0.14)', color: 'rgba(245,232,207,0.6)' }
                }
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Clavier d'une octave */}
        <div onKeyDown={onClavier} aria-label={tx.clavier} role="group" className="relative h-28 select-none">
          <div className="flex h-full gap-[3px]">
            {NOMS.map((nom, i) =>
              NOIRES.has(i) ? null : (
                <button
                  key={i}
                  ref={(el) => {
                    toucheRefs.current[i] = el;
                  }}
                  type="button"
                  aria-label={`${tx.note} ${nom}${i === 12 ? ' +1' : ''}`}
                  onPointerDown={() => tirer(i, true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      tirer(i, true);
                    }
                  }}
                  className="flex flex-1 items-end justify-center rounded-b-lg bg-cream/90 pb-1.5 font-mono text-[10px] text-night/50 outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  {TOUCHES[i].toUpperCase()}
                </button>
              ),
            )}
          </div>
          {NOMS.map((nom, i) => {
            if (!NOIRES.has(i)) return null;
            // Position : entre les deux blanches voisines (8 blanches sur la largeur).
            const blanchesAvant = NOMS.slice(0, i).filter((_, k) => !NOIRES.has(k)).length;
            return (
              <button
                key={i}
                ref={(el) => {
                  toucheRefs.current[i] = el;
                }}
                type="button"
                aria-label={`${tx.note} ${nom}`}
                onPointerDown={() => tirer(i, true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    tirer(i, true);
                  }
                }}
                className="absolute top-0 flex h-[58%] w-[8%] -translate-x-1/2 items-end justify-center rounded-b-md pb-1 font-mono text-[9px] text-cream/50 outline-none focus-visible:ring-2 focus-visible:ring-gold"
                style={{ left: `${(blanchesAvant / 8) * 100}%`, background: `linear-gradient(180deg, #2a1622, #0d050a)`, boxShadow: `inset 0 -3px 0 ${accent}88` }}
              >
                {TOUCHES[i].toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      <p className="border-t border-cream/10 px-4 py-3 text-xs text-cream/50 sm:px-5">{tx.hint}</p>
    </div>
  );
}
