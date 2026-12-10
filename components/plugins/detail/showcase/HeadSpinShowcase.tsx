'use client';

import { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import { useCalm, usePageVisible } from '../hooks';
import type { ShowcaseProps } from '.';

/**
 * Head Spin, vu de dessus : la tête au centre (l'avant en haut), le son qui
 * tourne autour sur la forme choisie, calé sur le tempo (ici 120 BPM).
 * Les formes reprennent celles du plugin (headspin/Source/ShapeBank.h) :
 * rond, ovale (plus large que profond), triangle pointe devant, carré,
 * huit autour des oreilles, étoile à cinq branches, et le dessin à main
 * levée (rayon borné entre 0,3 et 1,55, lissé, comme normaliseDrawing).
 * GROOVE marque une pause sur chaque temps ; MIX ramène le son au centre
 * de la tête (MIX à 0 : le son intact). Les oreilles et les niveaux G / D
 * suivent la position du son.
 */

type P = [number, number]; // x : droite, y : avant (repère du plugin)
const TAU = Math.PI * 2;
const N = 256;
const TEMPS_S = 0.5; // une noire à 120 BPM
const MESURE_S = 2;

/* ── Les formes (ShapeBank.h) ───────────────────────────────────────── */
function polygone(v: P[], u: number): P {
  const pos = (u - Math.floor(u)) * v.length;
  const i = Math.floor(pos) % v.length;
  const j = (i + 1) % v.length;
  const f = pos - Math.floor(pos);
  return [v[i][0] + f * (v[j][0] - v[i][0]), v[i][1] + f * (v[j][1] - v[i][1])];
}
const S3 = Math.sin(TAU / 3);
const C3 = Math.cos(TAU / 3);
const TRIANGLE: P[] = [
  [0, 1],
  [S3, C3],
  [-S3, C3],
];
const H = 0.8;
const CARRE: P[] = [
  [0, H],
  [H, H],
  [H, 0],
  [H, -H],
  [0, -H],
  [-H, -H],
  [-H, 0],
  [-H, H],
];
const ETOILE: P[] = Array.from({ length: 10 }, (_, k) => {
  const a = (TAU * k) / 10;
  const r = k % 2 === 0 ? 1.05 : 0.45;
  return [r * Math.sin(a), r * Math.cos(a)] as P;
});
const BASES: ((u: number) => P)[] = [
  (u) => [Math.sin(TAU * u), Math.cos(TAU * u)],
  (u) => [Math.sin(TAU * u), 0.55 * Math.cos(TAU * u)],
  (u) => polygone(TRIANGLE, u),
  (u) => polygone(CARRE, u),
  (u) => [1.2 * Math.sin(TAU * u), 0.8 + 0.7 * Math.sin(2 * TAU * u)],
  (u) => polygone(ETOILE, u),
];

/** Rééchantillonne un chemin fermé à vitesse constante (N points). */
function aVitesseConstante(brut: P[]): P[] {
  const m = brut.length;
  const cumul = [0];
  for (let k = 1; k <= m; k++) {
    const a = brut[k - 1];
    const b = brut[k % m];
    cumul.push(cumul[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cumul[m] || 1;
  const out: P[] = [];
  let k = 0;
  for (let i = 0; i < N; i++) {
    const cible = (i / N) * total;
    while (k < m - 1 && cumul[k + 1] < cible) k++;
    const a = brut[k];
    const b = brut[(k + 1) % m];
    const seg = cumul[k + 1] - cumul[k] || 1;
    const f = (cible - cumul[k]) / seg;
    out.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]);
  }
  return out;
}

const FORMES: P[][] = BASES.map((f) => aVitesseConstante(Array.from({ length: 1200 }, (_, k) => f(k / 1200))));

/** Le dessin à main levée, mis au propre comme dans le plugin. */
function normaliseDessin(brut: P[]): P[] | null {
  if (brut.length < 8) return null;
  let p = aVitesseConstante(brut).map(([x, y]) => {
    const r = Math.hypot(x, y);
    if (r < 1e-9) return [0, 0.3] as P;
    const c = Math.min(1.55, Math.max(0.3, r));
    return [(x * c) / r, (y * c) / r] as P;
  });
  for (let passe = 0; passe < 4; passe++) {
    p = p.map((_, k) => {
      let sx = 0;
      let sy = 0;
      for (let j = -2; j <= 2; j++) {
        const q = p[(k + j + N) % N];
        sx += q[0];
        sy += q[1];
      }
      return [sx / 5, sy / 5] as P;
    });
  }
  return aVitesseConstante(p);
}

function auPoint(pts: P[], u: number): P {
  const f = (((u % 1) + 1) % 1) * N;
  const i = Math.floor(f) % N;
  const j = (i + 1) % N;
  const t = f - Math.floor(f);
  return [pts[i][0] + t * (pts[j][0] - pts[i][0]), pts[i][1] + t * (pts[j][1] - pts[i][1])];
}

const r2 = (v: number) => Math.round(v * 1000) / 1000;
/** Repère du plugin → écran (l'avant en haut). */
const ecran = (p: P, mix = 1) => `${r2(p[0] * mix)} ${r2(-p[1] * mix)}`;
function chemin(pts: P[]): string {
  return pts.map((p, k) => `${k ? 'L' : 'M'}${ecran(p)}`).join('') + 'Z';
}

/* ── Textes ─────────────────────────────────────────────────────────── */
const TXT = {
  fr: {
    formes: ['Rond', 'Ovale', 'Triangle', 'Carré', 'Huit', 'Étoile', 'Dessin'],
    forme: 'Forme',
    division: 'Division',
    divisions: ['4 mesures', '2 mesures', '1 mesure', '1/2', '1/4'],
    divisionsNote: 'Dans le plugin : de 8 mesures à 1/32, pointé, triolet, ou en Hz.',
    groove: 'GROOVE : une pause sur chaque temps',
    mix: 'Mix',
    dessine: 'Dessine un chemin autour de la tête',
    redessiner: 'Redessiner',
    lire: 'Lancer le mouvement',
    pause: 'Mettre en pause',
    avant: 'Avant',
    arriere: 'Arrière',
    gauche: 'Gauche',
    droite: 'Droite',
    centre: 'Dans la tête',
    g: 'G',
    d: 'D',
    hint: 'Choisis une forme, ou dessine la tienne. MIX à 0 : le son intact, au centre.',
  },
  en: {
    formes: ['Circle', 'Oval', 'Triangle', 'Square', 'Eight', 'Star', 'Draw'],
    forme: 'Shape',
    division: 'Division',
    divisions: ['4 bars', '2 bars', '1 bar', '1/2', '1/4'],
    divisionsNote: 'In the plugin: 8 bars to 1/32, dotted, triplet, or in Hz.',
    groove: 'GROOVE: a rest on every beat',
    mix: 'Mix',
    dessine: 'Draw a path around the head',
    redessiner: 'Redraw',
    lire: 'Start the motion',
    pause: 'Pause',
    avant: 'Front',
    arriere: 'Back',
    gauche: 'Left',
    droite: 'Right',
    centre: 'Inside the head',
    g: 'L',
    d: 'R',
    hint: 'Pick a shape, or draw your own. MIX at 0: the sound untouched, in the centre.',
  },
};

const DIVISIONS_MESURES = [4, 2, 1, 0.5, 0.25];
const DESSIN = 6;

export default function HeadSpinShowcase({ plugin }: ShowcaseProps) {
  const { lang } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const { accent, accent2, background } = plugin.colors;
  const calm = useCalm();
  const visible = usePageVisible();
  const boite = useRef<HTMLDivElement>(null);
  const inView = useInView(boite, { amount: 0.2 });

  const [forme, setForme] = useState(0);
  const [division, setDivision] = useState(2); // 1 mesure (défaut du plugin)
  const [groove, setGroove] = useState(false);
  const [mix, setMix] = useState(1);
  const [dessin, setDessin] = useState<P[] | null>(null);
  const [dessine, setDessine] = useState(false);
  const [lecture, setLecture] = useState<boolean | null>(null);
  const enLecture = lecture ?? !calm;
  const id = `gk-hs-${plugin.slug}`;

  // Paramètres lus par la boucle (sans la relancer)
  const mixRef = useRef(mix);
  mixRef.current = mix;
  const grooveRef = useRef(groove);
  grooveRef.current = groove;
  const periodeRef = useRef(DIVISIONS_MESURES[division] * MESURE_S);
  periodeRef.current = DIVISIONS_MESURES[division] * MESURE_S;

  const u = useRef(0);
  const temps = useRef(0);
  const actuels = useRef<P[]>(FORMES[0]);
  const morph = useRef<{ de: P[]; vers: P[]; t0: number } | null>(null);

  const formeRef = useRef<SVGPathElement>(null);
  const source = useRef<SVGGElement>(null);
  const traine = useRef<(SVGPathElement | null)[]>([]);
  const oreilleG = useRef<SVGEllipseElement>(null);
  const oreilleD = useRef<SVGEllipseElement>(null);
  const niveauG = useRef<HTMLDivElement>(null);
  const niveauD = useRef<HTMLDivElement>(null);
  const position = useRef<HTMLSpanElement>(null);
  const traitDessin = useRef<SVGPolylineElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  /** Dessine tout à la position courante (DOM direct, pas de rendu React). */
  const dessiner = (now: number) => {
    const m = morph.current;
    if (m) {
      const k = Math.min(1, (now - m.t0) / 450);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      actuels.current = m.de.map((a, i) => [a[0] + (m.vers[i][0] - a[0]) * e, a[1] + (m.vers[i][1] - a[1]) * e]);
      if (k >= 1) morph.current = null;
    }
    const pts = actuels.current;
    formeRef.current?.setAttribute('d', chemin(pts));
    const mx = mixRef.current;
    const p = auPoint(pts, u.current);
    source.current?.setAttribute('transform', `translate(${ecran(p, mx)})`);

    // Traîne : quatre tronçons de plus en plus pâles derrière le son
    traine.current.forEach((el, s) => {
      if (!el) return;
      let d = '';
      for (let k = 0; k <= 12; k++) {
        const q = auPoint(pts, u.current - (s * 0.05 + (k / 12) * 0.05));
        d += `${k ? 'L' : 'M'}${ecran(q, mx)}`;
      }
      el.setAttribute('d', d);
    });

    // Oreilles : panoramique à puissance constante, un peu d'ombre derrière
    const x = p[0] * mx;
    const y = p[1] * mx;
    const pan = Math.max(-1, Math.min(1, x / 1.1));
    const ombre = y < 0 ? 0.82 : 1;
    const dist = Math.hypot(x, y);
    const att = Math.max(0.7, Math.min(1, 1.15 - 0.25 * dist));
    const gG = Math.cos(((pan + 1) * Math.PI) / 4) * ombre * att;
    const gD = Math.sin(((pan + 1) * Math.PI) / 4) * ombre * att;
    oreilleG.current?.setAttribute('opacity', (0.25 + 0.75 * gG).toFixed(3));
    oreilleD.current?.setAttribute('opacity', (0.25 + 0.75 * gD).toFixed(3));
    if (niveauG.current) niveauG.current.style.height = `${Math.round(gG * 100)}%`;
    if (niveauD.current) niveauD.current.style.height = `${Math.round(gD * 100)}%`;

    // Où est le son ?
    let ou = tx.centre;
    if (dist > 0.35) {
      const a = (Math.atan2(x, y) * 180) / Math.PI;
      ou = Math.abs(a) < 45 ? tx.avant : Math.abs(a) > 135 ? tx.arriere : a > 0 ? tx.droite : tx.gauche;
    }
    if (position.current && position.current.textContent !== ou) position.current.textContent = ou;
  };

  // Boucle d'animation : seulement visible, et en lecture
  useEffect(() => {
    if (!enLecture || !inView || !visible) return;
    let raf = 0;
    let avant = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - avant) / 1000);
      avant = now;
      temps.current += dt;
      // GROOVE : à l'arrêt au début de chaque temps, puis rattrape (vitesse moyenne 1)
      let vitesse = 1;
      if (grooveRef.current) {
        const f = (temps.current / TEMPS_S) % 1;
        vitesse = f < 0.3 ? 0 : (Math.sin((Math.PI * (f - 0.3)) / 0.7) * (Math.PI / 2)) / 0.7;
      }
      u.current = (u.current + (dt / periodeRef.current) * vitesse) % 1;
      dessiner(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enLecture, inView, visible, lang]);

  // À l'arrêt, un changement se voit tout de suite (sans transition)
  useEffect(() => {
    if (enLecture && inView && visible) return;
    if (morph.current) {
      actuels.current = morph.current.vers;
      morph.current = null;
    }
    dessiner(performance.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forme, mix, dessin, enLecture, inView, visible, lang]);

  const allerVers = (pts: P[]) => {
    morph.current = { de: actuels.current, vers: pts, t0: performance.now() };
  };

  const choisirForme = (i: number) => {
    setForme(i);
    if (i === DESSIN) {
      if (dessin) allerVers(dessin);
      else setDessine(true);
    } else {
      setDessine(false);
      allerVers(FORMES[i]);
    }
  };

  /* ── Dessin à main levée ─────────────────────────────────────────── */
  const trace = useRef<P[] | null>(null);
  const versRepere = (cx: number, cy: number): P => {
    const r = svg.current?.getBoundingClientRect();
    if (!r || r.width === 0) return [0, 0];
    return [((cx - r.left) / r.width) * 3.8 - 1.9, -(((cy - r.top) / r.height) * 3.8 - 1.9)];
  };
  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dessine) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    trace.current = [versRepere(e.clientX, e.clientY)];
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const t = trace.current;
    if (!t) return;
    t.push(versRepere(e.clientX, e.clientY));
    traitDessin.current?.setAttribute('points', t.map((p) => ecran(p).replace(' ', ',')).join(' '));
  };
  const onUp = () => {
    const t = trace.current;
    trace.current = null;
    traitDessin.current?.setAttribute('points', '');
    if (!t) return;
    const propre = normaliseDessin(t);
    if (!propre) return;
    setDessin(propre);
    setDessine(false);
    allerVers(propre);
  };

  const puce = (actif: boolean) =>
    `rounded-full border px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
      actif ? 'border-transparent text-night' : 'border-cream/15 text-cream/70 hover:border-cream/30 hover:text-cream'
    }`;
  const fond = (actif: boolean) => (actif ? { background: `linear-gradient(135deg, ${accent}, ${accent2})` } : undefined);

  return (
    <div
      ref={boite}
      className="grid gap-4 overflow-hidden rounded-[1.5rem] border border-cream/10 bg-[#120810] p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:gap-8"
    >
      {/* ── Vue de dessus ───────────────────────────────────────────── */}
      <div className="flex items-stretch gap-3">
        <Niveau label={tx.g} barre={niveauG} accent={accent} accent2={accent2} />
        <div className="relative mx-auto aspect-square w-full max-w-[24rem] flex-1">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-[12%] rounded-full opacity-40 blur-3xl"
            style={{ background: `radial-gradient(circle, ${accent}, transparent 70%)` }}
          />
          <svg
            ref={svg}
            viewBox="-1.9 -1.9 3.8 3.8"
            className={`relative h-full w-full ${dessine ? 'cursor-crosshair touch-none' : 'touch-pan-y'}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            role="img"
            aria-label={`${plugin.name} · ${tx.formes[forme]}`}
          >
            <defs>
              <radialGradient id={`${id}-src`}>
                <stop offset="0" stopColor="#F5E8CF" />
                <stop offset="0.35" stopColor={accent2} />
                <stop offset="1" stopColor={accent2} stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${id}-tete`} cx="0.45" cy="0.4" r="0.7">
                <stop offset="0" stopColor="#3a2733" />
                <stop offset="1" stopColor={background} />
              </radialGradient>
            </defs>

            {/* Repères */}
            <circle r="1" fill="none" stroke="rgba(245,232,207,0.08)" strokeWidth="0.01" strokeDasharray="0.04 0.05" />
            <circle r="1.5" fill="none" stroke="rgba(245,232,207,0.05)" strokeWidth="0.01" />
            <line x1="0" y1="-1.75" x2="0" y2="1.75" stroke="rgba(245,232,207,0.05)" strokeWidth="0.01" />
            <line x1="-1.75" y1="0" x2="1.75" y2="0" stroke="rgba(245,232,207,0.05)" strokeWidth="0.01" />
            <text x="0" y="-1.72" textAnchor="middle" fontSize="0.11" fontWeight="700" letterSpacing="0.03" fill="rgba(245,232,207,0.4)">
              {tx.avant.toUpperCase()}
            </text>
            <text x="0" y="1.82" textAnchor="middle" fontSize="0.11" fontWeight="700" letterSpacing="0.03" fill="rgba(245,232,207,0.4)">
              {tx.arriere.toUpperCase()}
            </text>

            {/* La forme suivie */}
            <path
              ref={formeRef}
              d={chemin(FORMES[0])}
              fill="none"
              stroke={accent}
              strokeOpacity="0.35"
              strokeWidth="0.022"
              strokeLinejoin="round"
            />

            {/* La tête, vue de dessus (l'avant en haut) */}
            <g>
              <ellipse cx="0" cy="0.08" rx="0.62" ry="0.2" fill="#2a1824" stroke="rgba(245,232,207,0.12)" strokeWidth="0.01" />
              <ellipse ref={oreilleG} cx="-0.33" cy="0" rx="0.07" ry="0.12" fill={accent2} opacity="0.6" />
              <ellipse ref={oreilleD} cx="0.33" cy="0" rx="0.07" ry="0.12" fill={accent2} opacity="0.6" />
              <ellipse cx="0" cy="0" rx="0.31" ry="0.36" fill={`url(#${id}-tete)`} stroke={accent} strokeWidth="0.018" />
              <path d="M-0.06 -0.34 L0 -0.45 L0.06 -0.34 Z" fill={accent} />
              <path d="M-0.24 0.06 Q0 -0.2 0.24 0.06" fill="none" stroke="rgba(245,232,207,0.18)" strokeWidth="0.02" strokeLinecap="round" />
            </g>

            {/* Traîne puis le son */}
            {[0, 1, 2, 3].map((s) => (
              <path
                key={s}
                ref={(el) => {
                  traine.current[s] = el;
                }}
                fill="none"
                stroke={accent2}
                strokeOpacity={0.85 - s * 0.2}
                strokeWidth={0.06 - s * 0.012}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            <g ref={source}>
              <circle r="0.22" fill={`url(#${id}-src)`} opacity="0.7" />
              <circle r="0.075" fill="#F5E8CF" />
              <path d="M-0.02 0.03 v-0.07 l0.05 -0.012 v0.06" fill="none" stroke={background} strokeWidth="0.014" strokeLinecap="round" />
            </g>

            {/* Le trait en cours de dessin */}
            <polyline
              ref={traitDessin}
              points=""
              fill="none"
              stroke="#F5E8CF"
              strokeWidth="0.03"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {dessine && (
            <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs font-semibold text-cream">
              {tx.dessine}
            </p>
          )}
          <span
            className="absolute left-0 top-0 rounded-full border border-cream/10 bg-night-deep/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-cream/70"
            aria-live="off"
          >
            <span ref={position}>{tx.avant}</span>
          </span>
          <button
            type="button"
            onClick={() => setLecture(!enLecture)}
            aria-label={enLecture ? tx.pause : tx.lire}
            className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
            style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }}
          >
            {enLecture ? <Pause className="h-4 w-4 fill-night text-night" /> : <Play className="h-4 w-4 fill-night text-night" />}
          </button>
        </div>
        <Niveau label={tx.d} barre={niveauD} accent={accent} accent2={accent2} />
      </div>

      {/* ── Réglages ────────────────────────────────────────────────── */}
      <div className="flex flex-col justify-center gap-5">
        <fieldset>
          <legend className="text-[11px] font-bold uppercase tracking-[0.2em] text-cream/45">{tx.forme}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {tx.formes.map((nom, i) => (
              <button key={nom} type="button" aria-pressed={forme === i} onClick={() => choisirForme(i)} className={puce(forme === i)} style={fond(forme === i)}>
                {nom}
              </button>
            ))}
            {forme === DESSIN && dessin && !dessine && (
              <button type="button" onClick={() => setDessine(true)} className={puce(false)}>
                {tx.redessiner}
              </button>
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-[11px] font-bold uppercase tracking-[0.2em] text-cream/45">{tx.division}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {tx.divisions.map((nom, i) => (
              <button key={nom} type="button" aria-pressed={division === i} onClick={() => setDivision(i)} className={puce(division === i)} style={fond(division === i)}>
                {nom}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-cream/40">{tx.divisionsNote}</p>
        </fieldset>

        <button
          type="button"
          aria-pressed={groove}
          onClick={() => setGroove(!groove)}
          className="flex items-center gap-3 text-left text-xs font-semibold text-cream/75"
        >
          <span
            aria-hidden
            className="relative h-6 w-11 flex-none rounded-full border border-cream/15 transition-colors"
            style={groove ? { background: `linear-gradient(90deg, ${accent}, ${accent2})` } : undefined}
          >
            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-cream transition-all ${groove ? 'left-[1.4rem]' : 'left-0.5'}`} />
          </span>
          {tx.groove}
        </button>

        <Glissiere
          valeur={mix}
          onChange={setMix}
          label={tx.mix}
          bas="DRY"
          haut="SPIN"
          texte={`MIX ${Math.round(mix * 100)} %`}
          accent={accent}
          accent2={accent2}
        />
        <p className="text-xs leading-relaxed text-cream/45">{tx.hint}</p>
      </div>
    </div>
  );
}

/** Niveau d'une oreille (G / D), mis à jour par la boucle. */
function Niveau({
  label,
  barre,
  accent,
  accent2,
}: {
  label: string;
  barre: React.RefObject<HTMLDivElement>;
  accent: string;
  accent2: string;
}) {
  return (
    <div aria-hidden className="flex w-3 flex-none flex-col items-center gap-2 sm:w-4">
      <div className="relative w-full flex-1 overflow-hidden rounded-full bg-cream/[0.06]">
        <div
          ref={barre}
          className="absolute inset-x-0 bottom-0 rounded-full"
          style={{ height: '70%', background: `linear-gradient(to top, ${accent}, ${accent2})` }}
        />
      </div>
      <span className="text-[10px] font-bold text-cream/50">{label}</span>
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
        <span className="tabular-nums text-cream">{texte}</span>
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
        className="relative mt-1 h-8 cursor-pointer touch-pan-y rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-cream/10" />
        <div
          className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full"
          style={{ width: `${valeur * 100}%`, background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
        />
        <div
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#120810] shadow-lg"
          style={{ left: `${valeur * 100}%`, background: accent2 }}
        />
      </div>
    </div>
  );
}
