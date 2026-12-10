'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Slapper : quatre cordes de basse vues de côté, au-dessus des frettes.
 * On frappe une corde au doigt, en slap, en pop ou en ghost note, et elle
 * vibre ; le knob FUNK change la frappe comme dans le plugin
 * (slapper/Source/FunkMap.h) :
 *  - dureté du pouce / des doigts : funk^0,8 ;
 *  - frettes (l'action) : 0,15 + 0,85 × funk^1,5 — la corde vient claquer
 *    sur les frettes, surtout en haut du knob ;
 *  - rebond du pouce (seconde frappe) : 0,05 + 0,40 × funk² ;
 *  - saturation ajoutée : 0,45 × funk² ; brillance : −0,25 + 0,60 × funk ;
 *  - sub : 0,75 − 0,35 × funk.
 * La frappe : ATTACK 0 = doigt, 0,5 = slap, 1 = pop (SlapperProcessor.cpp) ;
 * le pouce et le pop frappent vers le bout du manche (SlapperVoice.cpp) ;
 * une ghost note est un bruit sourd et étouffé, sans sub.
 * Les presets montrés sont les vrais (Presets/*.json : FUNK et ATTACK).
 * Rien n'est joué : c'est une image du geste, au ralenti.
 */

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const FUNK = {
  durete: (f: number) => Math.pow(clamp01(f), 0.8),
  frettes: (f: number) => 0.15 + 0.85 * Math.pow(clamp01(f), 1.5),
  rebond: (f: number) => 0.05 + 0.4 * clamp01(f) * clamp01(f),
  saturation: (f: number) => 0.45 * clamp01(f) * clamp01(f),
  brillance: (f: number) => -0.25 + 0.6 * clamp01(f),
  sub: (f: number) => 0.75 - 0.35 * clamp01(f),
};

/** Distance corde-frettes (en amplitude) : l'action baisse quand FUNK monte. */
const buteeDe = (f: number) => 1.1 - 0.7 * FUNK.frettes(f);

type Frappe = 'doigt' | 'slap' | 'pop' | 'ghost';

const PRESETS: { name: string; funk: number; frappe: Frappe }[] = [
  { name: 'Soul Mute', funk: 0.15, frappe: 'doigt' },
  { name: 'Finger Round', funk: 0.2, frappe: 'doigt' },
  { name: 'Pop Shop', funk: 0.6, frappe: 'pop' },
  { name: 'Thumb Party', funk: 0.85, frappe: 'slap' },
  { name: 'Slap Attack', funk: 1, frappe: 'slap' },
];

const CORDES = ['G', 'D', 'A', 'E'];
const W = 1000;
const HC = 70; // hauteur d'une voie de corde (unités SVG)
const H = HC * CORDES.length;
const POINTS = 90;
const MODES = 9;
/** Ralenti : la fondamentale vibre à 6 Hz à l'écran. */
const F1 = 6;
/** Frettes : abscisses (règle des 2^(1/12), sur la portion visible du manche). */
const FRETTES = Array.from({ length: 12 }, (_, k) => 1 - Math.pow(2, -(k + 1) / 12)).map((x) => x / (1 - Math.pow(2, -13 / 12)));

type Coup = {
  t0: number;
  frappe: Frappe;
  funk: number;
};

/** Forme et devenir d'un coup : coefficients des modes, amortissements, butée des frettes. */
function modele(c: Coup) {
  const f = c.funk;
  const dur = FUNK.durete(f);
  const bril = FUNK.brillance(f);
  const ghost = c.frappe === 'ghost';
  // Point de frappe : le doigt tire la corde plus loin du chevalet, pouce et pop vers le bout du manche.
  const p = c.frappe === 'doigt' ? 0.22 : 0.3;
  // Sens : le doigt et le pop tirent la corde vers le haut ; le pouce l'enfonce vers les frettes.
  const sens = c.frappe === 'slap' ? -1 : 1;
  const ampl = ghost ? 0.25 : c.frappe === 'doigt' ? 0.55 + 0.25 * dur : 0.75 + 0.25 * dur;
  const coefs: number[] = [];
  const amort: number[] = [];
  for (let n = 1; n <= MODES; n++) {
    // Corde pincée en p (triangle) : sin(nπp) / n² ; plus la frappe est dure et brillante, plus les harmoniques restent.
    let a = Math.sin(n * Math.PI * p) / (n * n);
    const eclat = c.frappe === 'doigt' ? 0.4 * dur : 1.2 * dur + (c.frappe === 'pop' ? 0.8 : 0);
    a *= 1 + eclat * (n - 1) * 0.35 * (1 + bril);
    coefs.push(a);
    // Les harmoniques s'éteignent plus vite ; une ghost note s'étouffe tout de suite.
    const base = ghost ? 0.09 : c.frappe === 'doigt' ? 1.6 : 1.2;
    amort.push(base / (1 + 0.35 * (n - 1) * (1.2 - 0.5 * (1 + bril))));
  }
  const norme = Math.max(...Array.from({ length: 30 }, (_, i) => {
    const x = (i + 0.5) / 30;
    return Math.abs(coefs.reduce((s, a, k) => s + a * Math.sin((k + 1) * Math.PI * x), 0));
  }));
  return {
    coefs: coefs.map((a) => (a / (norme || 1)) * ampl * sens),
    amort,
    // Butée : distance corde-frettes, plus courte quand FUNK monte (l'action basse fait claquer).
    butee: ghost ? 1 : buteeDe(f),
    // Rebond du pouce, seulement en slap / pop.
    rebond: c.frappe === 'slap' || c.frappe === 'pop' ? FUNK.rebond(f) : 0,
  };
}

const TXT = {
  fr: {
    funk: 'FUNK',
    funkAria: 'FUNK, le knob principal',
    frappes: { doigt: 'Doigt', slap: 'Slap', pop: 'Pop', ghost: 'Ghost' } as Record<Frappe, string>,
    frappeAria: 'Frappe',
    corde: 'Corde',
    rond: 'basse ronde',
    agressif: 'slap agressif',
    mesures: {
      durete: 'Dureté',
      frettes: 'Frettes',
      rebond: 'Rebond',
      saturation: 'Saturation',
      brillance: 'Brillance',
      sub: 'Sub',
    },
    enveloppe: 'Le coup',
    hint: 'Clique sur une corde (ou ses boutons) pour la frapper ; FUNK change la frappe comme dans le plugin, montrée au ralenti.',
  },
  en: {
    funk: 'FUNK',
    funkAria: 'FUNK, the main knob',
    frappes: { doigt: 'Finger', slap: 'Slap', pop: 'Pop', ghost: 'Ghost' } as Record<Frappe, string>,
    frappeAria: 'Technique',
    corde: 'String',
    rond: 'round bass',
    agressif: 'aggressive slap',
    mesures: {
      durete: 'Hardness',
      frettes: 'Fret clank',
      rebond: 'Rebound',
      saturation: 'Drive',
      brillance: 'Brightness',
      sub: 'Sub',
    },
    enveloppe: 'The hit',
    hint: 'Click a string (or its buttons) to hit it; FUNK changes the hit as in the plugin, shown in slow motion.',
  },
};

/** Groove de la démo : (corde, frappe) par double croche ; null = silence. */
const GROOVE: ([number, Frappe] | null)[] = [
  [3, 'slap'], null, [3, 'ghost'], [3, 'slap'],
  null, [0, 'pop'], [2, 'ghost'], null,
  [2, 'slap'], null, [2, 'ghost'], [1, 'pop'],
  null, [3, 'ghost'], [0, 'pop'], null,
];

export default function SlapperShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2 } = plugin.colors;
  const id = `gk-slap-${plugin.slug}`;
  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  const [funk, setFunk] = useState(0.85);
  const [frappe, setFrappe] = useState<Frappe>('slap');
  const [dernier, setDernier] = useState<Coup>({ t0: 0, frappe: 'slap', funk: 0.85 });
  const reglages = useRef({ funk, frappe });
  reglages.current = { funk, frappe };

  const carte = useRef<HTMLDivElement>(null);
  const inView = useInView(carte, { amount: 0.25 });
  const coups = useRef<(Coup | null)[]>([null, null, null, null]);
  const cordes = useRef<(SVGPathElement | null)[]>([]);
  const lueurs = useRef<(SVGPathElement | null)[]>([]);
  const etincelles = useRef<(SVGGElement | null)[]>([]);
  const mascotteRef = useRef<HTMLDivElement>(null);
  const dernierGeste = useRef(-1e9);
  const enMarche = useRef(false);

  /** Dessine les quatre cordes à l'instant `now` (ms) ; vrai tant qu'une corde vibre. */
  const dessiner = (now: number) => {
    let vibre = false;
    for (let i = 0; i < CORDES.length; i++) {
      const el = cordes.current[i];
      const lueur = lueurs.current[i];
      const etin = etincelles.current[i];
      const y0 = HC * i + HC * 0.42;
      const c = coups.current[i];
      if (!el || !lueur) continue;
      if (!c) {
        const d = `M0 ${y0}L${W} ${y0}`;
        el.setAttribute('d', d);
        lueur.setAttribute('opacity', '0');
        etin?.setAttribute('opacity', '0');
        continue;
      }
      const m = modele(c);
      const t = (now - c.t0) / 1000;
      const amp = HC * 0.34;
      // Le rebond : une seconde frappe, plus petite, juste après la première (ralentie).
      const tRebond = 0.12;
      let energie = 0;
      let contact = false;
      let d = '';
      for (let k = 0; k <= POINTS; k++) {
        const x = k / POINTS;
        let y = 0;
        for (let n = 0; n < MODES; n++) {
          const dec = Math.exp(-t / m.amort[n]);
          let s = m.coefs[n] * Math.cos(2 * Math.PI * F1 * (n + 1) * t) * dec;
          if (m.rebond > 0 && t > tRebond) {
            s += m.coefs[n] * m.rebond * Math.sin(2 * Math.PI * F1 * (n + 1) * (t - tRebond)) * Math.exp(-(t - tRebond) / m.amort[n]);
          }
          y += s * Math.sin((n + 1) * Math.PI * x);
        }
        // Butée des frettes : vers le bas (y < 0), la corde ne passe pas sous la ligne des frettes.
        if (y < -m.butee) {
          y = -m.butee - (y + m.butee) * 0.15;
          contact = true;
        }
        energie = Math.max(energie, Math.abs(y));
        d += `${k ? 'L' : 'M'}${(x * W).toFixed(1)} ${(y0 - y * amp).toFixed(1)}`;
      }
      el.setAttribute('d', d);
      lueur.setAttribute('d', d);
      lueur.setAttribute('opacity', Math.min(0.6, energie * 0.8).toFixed(3));
      if (etin) etin.setAttribute('opacity', contact && c.frappe !== 'ghost' ? '1' : '0');
      if (energie > 0.004) vibre = true;
      else coups.current[i] = null;
    }
    return vibre;
  };

  const relancer = () => {
    if (enMarche.current) return;
    enMarche.current = true;
    const tick = (now: number) => {
      if (dessiner(now)) requestAnimationFrame(tick);
      else enMarche.current = false;
    };
    requestAnimationFrame(tick);
  };

  /** Frappe la corde i ; `quelle` force la frappe (démo), sinon celle choisie. */
  const frapper = (i: number, quelle?: Frappe, parGeste = true) => {
    if (parGeste) dernierGeste.current = performance.now();
    const coup: Coup = { t0: performance.now(), frappe: quelle ?? reglages.current.frappe, funk: reglages.current.funk };
    coups.current[i] = coup;
    setDernier(coup);
    const m = mascotteRef.current;
    if (m && !calm && coup.frappe !== 'ghost') {
      m.animate(
        [{ transform: 'translateY(0) rotate(0deg)' }, { transform: 'translateY(-6px) rotate(4deg)' }, { transform: 'translateY(0) rotate(0deg)' }],
        { duration: 240, easing: 'ease-out' },
      );
    }
    relancer();
  };

  // Démo : un groove funk tant que personne ne joue.
  useEffect(() => {
    if (calm || !inView || !visible) return;
    let pas = 0;
    const iv = window.setInterval(() => {
      if (performance.now() - dernierGeste.current < 6000) return;
      const n = GROOVE[pas % GROOVE.length];
      pas++;
      if (n) frapper(n[0], n[1], false);
    }, 260);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, inView, visible]);

  // Première image : cordes au repos.
  useEffect(() => {
    dessiner(performance.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── FUNK (curseur) ─────────────────────────────────────────────── */
  const piste = useRef<HTMLDivElement>(null);
  const tire = useRef(false);
  const valeurPointeur = (x: number) => {
    const r = piste.current?.getBoundingClientRect();
    if (!r || !r.width) return funk;
    return clamp01((x - r.left) / r.width);
  };
  const onFunkKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const pas: Record<string, number> = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 };
    let v: number | null = null;
    if (e.key in pas) v = funk + pas[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 1;
    if (v === null) return;
    e.preventDefault();
    setFunk(clamp01(Math.round(v * 100) / 100));
  };

  const mesures: [keyof typeof tx.mesures, number][] = [
    ['durete', FUNK.durete(funk)],
    ['frettes', FUNK.frettes(funk)],
    ['rebond', FUNK.rebond(funk) / 0.45],
    ['saturation', FUNK.saturation(funk) / 0.45],
    ['brillance', (FUNK.brillance(funk) + 0.25) / 0.6],
    ['sub', FUNK.sub(funk) / 0.75],
  ];

  // Enveloppe du dernier coup (dessin statique) : attaque, rebond, extinction, et le sub en pointillé.
  const env = (() => {
    const m = modele(dernier);
    const f = dernier.funk;
    const ghost = dernier.frappe === 'ghost';
    const tMax = 1.6;
    let d = '';
    let dSub = '';
    for (let k = 0; k <= 120; k++) {
      const t = (k / 120) * tMax;
      const attaque = ghost ? 0.35 : 0.55 + 0.45 * FUNK.durete(f);
      let a = attaque * Math.exp(-t / (ghost ? 0.06 : m.amort[0] * 0.6));
      if (m.rebond > 0 && t > 0.08) a += attaque * m.rebond * Math.exp(-(t - 0.08) / 0.15);
      // La saturation écrase le haut de l'enveloppe.
      const sat = FUNK.saturation(f);
      a = a / (1 + sat * a * 1.5);
      const x = (k / 120) * 300;
      d += `${k ? 'L' : 'M'}${x.toFixed(1)} ${(96 - Math.min(1, a) * 86).toFixed(1)}`;
      const s = ghost ? 0 : FUNK.sub(f) * 0.8 * Math.exp(-t / 0.9);
      dSub += `${k ? 'L' : 'M'}${x.toFixed(1)} ${(96 - s * 86).toFixed(1)}`;
    }
    return { d, dSub };
  })();

  const pc = `${Math.round(funk * 100)} %`;

  return (
    <div ref={carte} className="overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810]">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem]">
        {/* ── Le manche ───────────────────────────────────────────── */}
        <div className="relative" style={{ background: `linear-gradient(180deg, ${accent}14, transparent 60%)` }}>
          <div className="relative h-60 sm:h-72">
            <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              <defs>
                <linearGradient id={`${id}-bois`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#2a1520" />
                  <stop offset="1" stopColor="#170b12" />
                </linearGradient>
                <linearGradient id={`${id}-c`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#F5E8CF" />
                  <stop offset="0.5" stopColor={accent2} />
                  <stop offset="1" stopColor="#F5E8CF" />
                </linearGradient>
                <filter id={`${id}-flou`} x="-5%" y="-50%" width="110%" height="200%">
                  <feGaussianBlur stdDeviation="5" />
                </filter>
              </defs>
              <rect width={W} height={H} fill={`url(#${id}-bois)`} opacity="0.6" />
              {/* Frettes */}
              {FRETTES.map((x, k) => (
                <line key={k} x1={x * W} x2={x * W} y1="0" y2={H} stroke="rgba(245,232,207,0.14)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              ))}
              {[2, 4, 6, 8].map((k) => (
                <circle key={k} cx={((FRETTES[k] + FRETTES[k + 1]) / 2) * W} cy={H / 2} r="6" fill="rgba(245,232,207,0.12)" />
              ))}
              {CORDES.map((_, i) => {
                const y0 = HC * i + HC * 0.42;
                return (
                  <g key={i}>
                    {/* Ligne des frettes sous la corde : la butée */}
                    <line x1="0" x2={W} y1={y0 + HC * 0.34 * buteeDe(funk)} y2={y0 + HC * 0.34 * buteeDe(funk)} stroke="rgba(245,232,207,0.12)" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />
                    <path
                      ref={(el) => {
                        lueurs.current[i] = el;
                      }}
                      d={`M0 ${y0}L${W} ${y0}`}
                      fill="none"
                      stroke={accent}
                      strokeWidth="10"
                      filter={`url(#${id}-flou)`}
                      opacity="0"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      ref={(el) => {
                        cordes.current[i] = el;
                      }}
                      d={`M0 ${y0}L${W} ${y0}`}
                      fill="none"
                      stroke={`url(#${id}-c)`}
                      strokeWidth={1.5 + i * 0.9}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    {/* Étincelles : la corde touche les frettes */}
                    <g
                      ref={(el) => {
                        etincelles.current[i] = el;
                      }}
                      opacity="0"
                    >
                      {[0.27, 0.31, 0.35].map((x, k) => (
                        <circle key={k} cx={x * W} cy={y0 + HC * 0.34 * buteeDe(funk)} r={3 + k} fill={accent2} style={{ filter: `drop-shadow(0 0 6px ${accent2})` }} />
                      ))}
                    </g>
                  </g>
                );
              })}
            </svg>
            {/* Zones cliquables, une par corde (pas de blocage du défilement vertical) */}
            <div className="absolute inset-0 flex flex-col">
              {CORDES.map((nom, i) => (
                <button
                  key={nom}
                  type="button"
                  aria-label={`${tx.corde} ${nom}`}
                  onPointerDown={() => frapper(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      frapper(i);
                    }
                  }}
                  className="group relative flex-1 touch-pan-y outline-none focus-visible:bg-cream/[0.04]"
                >
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-cream/45 group-hover:text-cream/80">
                    {nom}
                  </span>
                </button>
              ))}
            </div>
            {mascotte && (
              <div className="pointer-events-none absolute -bottom-1 right-3 w-14 sm:w-20">
                <div ref={mascotteRef}>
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

          {/* Frappe + presets */}
          <div className="flex flex-wrap items-center gap-2 border-t border-cream/10 p-4 sm:px-5">
            <div role="group" aria-label={tx.frappeAria} className="flex gap-1 rounded-lg bg-cream/[0.05] p-1">
              {(['doigt', 'slap', 'pop', 'ghost'] as Frappe[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={frappe === f}
                  onClick={() => {
                    setFrappe(f);
                    reglages.current = { ...reglages.current, frappe: f };
                    frapper(f === 'pop' ? 0 : 3);
                  }}
                  className="rounded-md px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider transition-colors"
                  style={
                    frappe === f
                      ? { background: accent, color: '#160912' }
                      : { color: 'rgba(245,232,207,0.65)' }
                  }
                >
                  {tx.frappes[f]}
                </button>
              ))}
            </div>
            {PRESETS.map((p) => {
              const actif = Math.abs(funk - p.funk) < 0.001 && frappe === p.frappe;
              return (
                <button
                  key={p.name}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => {
                    setFunk(p.funk);
                    setFrappe(p.frappe);
                    reglages.current = { funk: p.funk, frappe: p.frappe };
                    frapper(p.frappe === 'pop' ? 0 : 3);
                  }}
                  className="rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                  style={
                    actif
                      ? { borderColor: accent, color: '#F5E8CF', background: `${accent}33` }
                      : { borderColor: 'rgba(245,232,207,0.14)', color: 'rgba(245,232,207,0.6)' }
                  }
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── FUNK et ce qu'il change ─────────────────────────────── */}
        <div className="space-y-4 border-t border-cream/10 p-4 sm:p-5 lg:border-l lg:border-t-0">
          <div>
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-xs font-bold tracking-[0.2em] text-cream/60">{tx.funk}</span>
              <span className="font-mono text-xl font-bold tabular-nums" style={{ color: accent }}>
                {pc}
              </span>
            </div>
            <div
              ref={piste}
              role="slider"
              tabIndex={0}
              aria-label={tx.funkAria}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(funk * 100)}
              aria-valuetext={pc}
              onKeyDown={onFunkKey}
              onPointerDown={(e) => {
                tire.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                setFunk(valeurPointeur(e.clientX));
              }}
              onPointerMove={(e) => {
                if (tire.current) setFunk(valeurPointeur(e.clientX));
              }}
              onPointerUp={() => {
                tire.current = false;
              }}
              onPointerCancel={() => {
                tire.current = false;
              }}
              className="relative mt-1 h-8 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-cream/10" />
              <span
                className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full"
                style={{ width: `${funk * 100}%`, background: `linear-gradient(90deg, ${accent2}, ${accent})` }}
              />
              <span
                className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-night"
                style={{ left: `${funk * 100}%`, background: '#F5E8CF', boxShadow: `0 0 12px ${accent}` }}
              />
            </div>
            <div className="flex justify-between text-[10px] uppercase tracking-[0.15em] text-cream/35">
              <span>{tx.rond}</span>
              <span>{tx.agressif}</span>
            </div>
          </div>

          <ul className="space-y-1.5">
            {mesures.map(([cle, v]) => (
              <li key={cle} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2 text-[11px] text-cream/60">
                <span>{tx.mesures[cle]}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-cream/10">
                  <span
                    className="block h-full rounded-full transition-[width] duration-200"
                    style={{ width: `${Math.round(clamp01(v) * 100)}%`, background: `linear-gradient(90deg, ${accent2}, ${accent})` }}
                  />
                </span>
              </li>
            ))}
          </ul>

          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-cream/40">
              {tx.enveloppe} · {tx.frappes[dernier.frappe]}
            </span>
            <svg aria-hidden viewBox="0 0 300 100" className="mt-1 h-20 w-full">
              <line x1="0" x2="300" y1="96" y2="96" stroke="rgba(245,232,207,0.15)" />
              <path d={env.dSub} fill="none" stroke="rgba(245,232,207,0.35)" strokeDasharray="3 4" strokeWidth="1.5" />
              <path d={`${env.d}L300 96L0 96Z`} fill={`${accent}2a`} />
              <path d={env.d} fill="none" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
      </div>

      <p className="border-t border-cream/10 px-4 py-3 text-xs text-cream/50 sm:px-5">{tx.hint}</p>
    </div>
  );
}
