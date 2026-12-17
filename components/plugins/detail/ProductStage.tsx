'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useInView } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { heroIsLandscape, imageSize, pluginImage, type Plugin } from '@/lib/plugins';
import { useCalm, usePageVisible } from './hooks';
import {
  KNOBS,
  angleFor,
  arcPath,
  createKnobStore,
  knobGeometry,
  valueLabel,
  type KnobSpec,
  type KnobStore,
} from './knobs';
import { ECRANS, HERO, knobVisible, type Zone } from './screens';
import { fill, type DetailText } from './text';
import { tx } from '@/lib/locales';

/** Période de l'aller-retour automatique du knob (au repos). */
const AUTO_S = 9;

/**
 * Hero produit : la fenêtre du plugin, grande, au centre. Le grand knob de
 * la capture est vivant : on le tourne à la souris, au doigt ou au clavier
 * (role="slider"), il tourne seul au repos ; la mascotte suit sa valeur.
 * Sur certains plugins, les boutons de la capture sont cliquables et
 * affichent la vraie capture de l'écran qu'ils ouvrent (voir screens.ts).
 * Version calme : rien ne bouge seul, le knob reste manipulable.
 */
export default function ProductStage({
  plugin,
  hasHero,
  hasMascot,
  dx,
}: {
  plugin: Plugin;
  hasHero: boolean;
  hasMascot: boolean;
  dx: DetailText;
}) {
  const calm = useCalm();
  const { accent, accent2, background } = plugin.colors;
  const paysage = heroIsLandscape(plugin.slug);
  const [heroW, heroH] = imageSize(plugin.slug, 'ui-hero.webp');
  const [mascotW, mascotH] = imageSize(plugin.slug, 'mascot.webp');
  const spec = hasHero ? KNOBS[plugin.slug] : undefined;
  const store = useMemo(() => createKnobStore(spec?.v0 ?? 0.75), [spec]);
  const imgRef = useRef<HTMLImageElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const mascotRef = useRef<HTMLDivElement>(null);
  const { lang, t } = useContent();
  const ecrans = hasHero ? ECRANS[plugin.slug] : undefined;
  const [ecran, setEcran] = useState(HERO);
  const [touche, setTouche] = useState(false);
  // Écran d'un autre format que la fenêtre principale (page STUDIO de Backwash) :
  // il s'affiche dans son propre cadre, sans le knob ni les flèches de preset.
  const memeFormat = (f: string) => {
    const [w, h] = imageSize(plugin.slug, f);
    return Math.abs(w * heroH - h * heroW) < 0.01 * w * heroH;
  };
  const surAutre = !memeFormat(ecran);
  const avecKnob = knobVisible(ecran) && !surAutre;

  const cliquer = (z: Zone) => {
    setTouche(true);
    const ouvert = ecran === z.vers || Boolean(z.groupe?.includes(ecran));
    setEcran(z.bascule && ouvert ? HERO : z.vers);
  };
  const defiler = (pas: number) => {
    const liste = ecrans?.presets?.ecrans;
    if (!liste) return;
    setTouche(true);
    const i = Math.max(0, liste.indexOf(ecran));
    setEcran(liste[(i + pas + liste.length) % liste.length]);
  };
  // Toutes les captures que les boutons peuvent afficher (hors fenêtre principale).
  const cibles = useMemo(
    () =>
      Array.from(new Set([...(ecrans?.zones.map((z) => z.vers) ?? []), ...(ecrans?.presets?.ecrans ?? [])])).filter(
        (f) => f !== HERO,
      ),
    [ecrans],
  );
  const [precharge, setPrecharge] = useState(false);
  useEffect(() => {
    if (!cibles.length) return;
    const go = () => setPrecharge(true);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    let id = 0;
    const lancer = () => {
      id = w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 2500 }) : window.setTimeout(go, 1200);
    };
    if (document.readyState === 'complete') lancer();
    else window.addEventListener('load', lancer, { once: true });
    return () => {
      window.removeEventListener('load', lancer);
      window.clearTimeout(id);
    };
  }, [cibles]);
  const ciblesHero = cibles.filter(memeFormat);
  const ciblesAutres = cibles.filter((f) => !memeFormat(f));
  const [autreW, autreH] = ciblesAutres.length ? imageSize(plugin.slug, ciblesAutres[0]) : [0, 0];
  const zones = (ecrans?.zones ?? []).filter((z) => !z.sur || z.sur.includes(ecran));
  const boutons = zones.map((z) => {
    const actif = ecran === z.vers || Boolean(z.groupe?.includes(ecran));
    return (
      <Bouton
        key={`${z.vers}-${z.r.join()}`}
        r={z.r}
        nom={t(z.nom)}
        presse={z.bascule ? actif : undefined}
        indice={!touche && !calm}
        accent={accent}
        onClick={() => cliquer(z)}
      />
    );
  });
  const nomEcran = ecrans?.zones.find((z) => z.vers === ecran && ecran !== HERO)?.nom;

  // La mascotte réagit à la valeur du knob (taille, inclinaison).
  useEffect(() => {
    if (!spec) return;
    const maj = (v: number) => {
      const el = mascotRef.current;
      if (!el) return;
      const t = spec.bipolar ? Math.abs(v * 2 - 1) : v;
      el.style.transform = `scale(${(0.9 + 0.22 * t).toFixed(3)}) rotate(${((v - 0.5) * 12).toFixed(2)}deg)`;
    };
    maj(store.get());
    return store.subscribe(maj);
  }, [store, spec]);

  return (
    <div className="relative w-full">
      {/* Lumières aux couleurs du plugin */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-[10%] -z-10 h-[80%] opacity-50 blur-3xl"
        style={{
          background: `radial-gradient(40% 50% at 50% 50%, ${accent}, transparent 70%), radial-gradient(30% 40% at 85% 55%, ${accent2}, transparent 70%)`,
        }}
      />

      <div className="relative flex items-center justify-center py-4">
        {hasHero && (
          <div className={`relative z-10 ${paysage ? 'w-[78%] sm:w-[68%]' : 'w-[62%] sm:w-[54%]'}`}>
            {/* (sur un écran d'un autre format, la fenêtre principale s'efface
                mais garde sa place : la page ne saute pas) */}
            <div
              aria-hidden
              className={`absolute inset-4 -z-10 rounded-[2rem] ${surAutre ? 'opacity-0' : ''}`}
              style={{ boxShadow: `0 30px 90px -20px ${accent}, 0 30px 60px -25px rgba(0,0,0,0.8)` }}
            />
            <div
              aria-hidden={surAutre || undefined}
              className={`relative overflow-hidden rounded-[1.2rem] border border-cream/15 transition-opacity sm:rounded-[1.4rem] ${
                calm ? 'duration-0' : 'duration-200'
              } ${surAutre ? 'pointer-events-none invisible opacity-0' : ''}`}
            >
              <Image
                ref={imgRef}
                src={pluginImage(plugin.slug, 'ui-hero.webp')}
                alt={`${plugin.name}, ${dx.interfaceAlt}`}
                width={heroW}
                height={heroH}
                priority
                sizes={paysage ? '(max-width: 640px) 80vw, 560px' : '(max-width: 640px) 62vw, 400px'}
                className="block h-auto w-full"
              />
              {/* Écrans ouverts par les boutons : leurs vraies captures, montées
                  en arrière-plan une fois la page calme (rien à attendre au
                  clic), puis affichées en fondu. Avant ça, l'écran demandé
                  seul est monté. */}
              {ciblesHero
                .filter((f) => precharge || f === ecran)
                .map((f) => (
                  <div
                    key={f}
                    aria-hidden={f !== ecran}
                    className={`absolute inset-0 transition-opacity ${calm ? 'duration-0' : 'duration-200'} ${
                      f === ecran ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  >
                    <Image
                      src={pluginImage(plugin.slug, f)}
                      alt={f === ecran ? `${plugin.name}, ${dx.interfaceAlt}` : ''}
                      width={heroW}
                      height={heroH}
                      loading="eager"
                      sizes={paysage ? '(max-width: 640px) 80vw, 560px' : '(max-width: 640px) 62vw, 400px'}
                      className="block h-auto w-full"
                    />
                  </div>
                ))}
              {spec && avecKnob && (
                <KnobOverlay
                  spec={spec}
                  imageW={heroW}
                  imageH={heroH}
                  imgRef={imgRef}
                  store={store}
                  readoutRef={readoutRef}
                  accent={accent}
                  accent2={accent2}
                  background={background}
                  calm={calm}
                  label={fill(dx.knobLabel, { name: plugin.name })}
                  centre={dx.centre}
                />
              )}

              {/* Boutons cliquables de la capture */}
              {!surAutre && boutons}
              {ecrans?.presets && !surAutre && (
                <>
                  <Bouton
                    r={ecrans.presets.gauche}
                    nom={tx({ fr: 'Preset précédent', en: 'Previous preset' }, lang)}
                    indice={false}
                    accent={accent}
                    onClick={() => defiler(-1)}
                  />
                  <Bouton
                    r={ecrans.presets.droite}
                    nom={tx({ fr: 'Preset suivant', en: 'Next preset' }, lang)}
                    indice={false}
                    accent={accent}
                    onClick={() => defiler(1)}
                  />
                </>
              )}
            </div>

            {/* Écrans d'un autre format : leur propre cadre, plus large que la
                fenêtre principale (toute la largeur de la colonne) et centré sur sa place */}
            {ciblesAutres.length > 0 && (
              <div
                aria-hidden={!surAutre || undefined}
                className={`absolute left-1/2 top-1/2 z-30 w-[160%] -translate-x-1/2 sm:w-[185%] -translate-y-1/2 transition-opacity ${
                  calm ? 'duration-0' : 'duration-200'
                } ${surAutre ? 'opacity-100' : 'pointer-events-none invisible opacity-0'}`}
              >
                <div
                  aria-hidden
                  className="absolute inset-4 -z-10 rounded-[2rem]"
                  style={{ boxShadow: `0 30px 90px -20px ${accent}, 0 30px 60px -25px rgba(0,0,0,0.8)` }}
                />
                <div className="relative overflow-hidden rounded-[1.2rem] border border-cream/15 bg-night sm:rounded-[1.4rem]">
                  <div style={{ aspectRatio: `${autreW} / ${autreH}` }} />
                  {ciblesAutres
                    .filter((f) => precharge || f === ecran)
                    .map((f) => (
                      <div
                        key={f}
                        aria-hidden={f !== ecran}
                        className={`absolute inset-0 transition-opacity ${calm ? 'duration-0' : 'duration-200'} ${
                          f === ecran ? 'opacity-100' : 'pointer-events-none opacity-0'
                        }`}
                      >
                        <Image
                          src={pluginImage(plugin.slug, f)}
                          alt={f === ecran ? `${plugin.name}, ${dx.interfaceAlt}` : ''}
                          width={autreW}
                          height={autreH}
                          loading="eager"
                          sizes="(max-width: 640px) 96vw, 720px"
                          className="block h-auto w-full"
                        />
                      </div>
                    ))}
                  {surAutre && boutons}
                </div>
              </div>
            )}

            {/* Mascotte : un seul petit accent, qui réagit au knob */}
            {hasMascot && (
              <div
                className={`pointer-events-none absolute z-20 transition-opacity ${surAutre ? 'opacity-0' : ''} ${
                  paysage ? '-bottom-8 -right-[6%] w-[17%]' : '-bottom-12 -right-[22%] w-[28%]'
                }`}
              >
                <div className={calm ? '' : 'gk-float'}>
                  <div ref={mascotRef} className="origin-bottom transition-transform duration-150 ease-out">
                    <Image
                      src={pluginImage(plugin.slug, 'mascot.webp')}
                      alt=""
                      width={mascotW}
                      height={mascotH}
                      sizes="(max-width: 640px) 22vw, 140px"
                      className="h-auto w-full drop-shadow-[0_12px_18px_rgba(0,0,0,0.55)]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {ecrans && (
        <p className="mt-6 text-center text-xs font-semibold uppercase tracking-[0.2em] text-cream/55" aria-live="polite">
          {nomEcran ? (
            <>
              <span style={{ color: accent }}>{t(nomEcran)}</span>
              <span aria-hidden> · </span>
              <button type="button" onClick={() => setEcran(HERO)} className="underline underline-offset-4 hover:text-cream">
                {tx({ fr: 'Retour', en: 'Back' }, lang)}
              </button>
            </>
          ) : (
            tx({ fr: 'Clique sur les boutons de la fenêtre', en: 'Click the buttons in the window' }, lang)
          )}
        </p>
      )}
      {spec && (
        <p
          aria-hidden={!avecKnob}
          className={`${avecKnob ? '' : 'invisible'} mt-3 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cream/55`}
        >
          <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
          {dx.knobHint}
          <span aria-hidden>·</span>
          <span ref={readoutRef} className="min-w-[4.5rem] font-bold tabular-nums text-cream">
            {valueLabel(spec.v0, spec.bipolar, dx.centre)}
          </span>
        </p>
      )}
    </div>
  );
}

/**
 * Le grand knob, posé exactement sur celui de la capture : un anneau redessiné
 * aux couleurs du plugin et le corps du knob découpé dans la même image,
 * qui tourne autour de son centre.
 */
function KnobOverlay({
  spec,
  imageW,
  imageH,
  imgRef,
  store,
  readoutRef,
  accent,
  accent2,
  background,
  calm,
  label,
  centre,
}: {
  spec: KnobSpec;
  imageW: number;
  imageH: number;
  imgRef: React.RefObject<HTMLImageElement>;
  store: KnobStore;
  readoutRef: React.RefObject<HTMLSpanElement>;
  accent: string;
  accent2: string;
  background: string;
  calm: boolean;
  label: string;
  centre: string;
}) {
  const g = knobGeometry(spec, imageW);
  const origine = spec.bipolar ? 0.5 : 0;
  const [src, setSrc] = useState('');
  const zoneRef = useRef<HTMLDivElement>(null);
  const arcRef = useRef<SVGPathElement>(null);
  const halo = useRef<SVGPathElement>(null);
  const corps = useRef<SVGGElement>(null);
  const touche = useRef(false);
  const visible = usePageVisible();
  const inView = useInView(zoneRef, { amount: 0.3 });
  const ids = `gk-knob-${spec.cx}-${spec.cy}`;

  // Le corps découpé reprend l'image déjà chargée (même fichier, pas de second téléchargement).
  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    const pret = () => setSrc(img.currentSrc || img.src);
    if (img.complete && img.naturalWidth) pret();
    else img.addEventListener('load', pret, { once: true });
    return () => img.removeEventListener('load', pret);
  }, [imgRef]);

  // Valeur → arc, rotation du corps, lecture et attributs ARIA (sans rendu React).
  useEffect(() => {
    const maj = (v: number) => {
      const d = arcPath(g.cx, g.cy, g.ring, origine, v);
      arcRef.current?.setAttribute('d', d);
      halo.current?.setAttribute('d', d);
      corps.current?.setAttribute(
        'transform',
        `rotate(${(angleFor(v) - angleFor(spec.v0)).toFixed(2)} ${g.cx} ${g.cy})`,
      );
      const texte = valueLabel(v, spec.bipolar, centre);
      if (readoutRef.current) readoutRef.current.textContent = texte;
      const z = zoneRef.current;
      if (z) {
        z.setAttribute('aria-valuenow', String(Math.round(v * 100)));
        z.setAttribute('aria-valuetext', texte);
      }
    };
    maj(store.get());
    return store.subscribe(maj);
  }, [store, g.cx, g.cy, g.ring, origine, spec.v0, spec.bipolar, centre, readoutRef, src]);

  // Au repos, le knob fait des allers-retours lents, jusqu'au premier contact.
  useEffect(() => {
    if (calm || !inView || !visible || touche.current) return;
    const A = 0.45;
    const phase = Math.asin(Math.max(-1, Math.min(1, (store.get() - 0.5) / A)));
    const debut = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      if (touche.current) return;
      const s = (t - debut) / 1000;
      store.set(0.5 + A * Math.sin((2 * Math.PI * s) / AUTO_S + phase));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [calm, inView, visible, store]);

  /* ── Manipulation ─────────────────────────────────────────── */
  const depart = useRef<{ x: number; y: number; v: number } | null>(null);
  const toucher = () => {
    touche.current = true;
  };
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    toucher();
    e.currentTarget.setPointerCapture(e.pointerId);
    depart.current = { x: e.clientX, y: e.clientY, v: store.get() };
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = depart.current;
    if (!d) return;
    // Vers le haut ou vers la droite : la valeur monte (180 px pour toute la course).
    store.set(d.v + (e.clientX - d.x - (e.clientY - d.y)) / 180);
  };
  const onUp = () => {
    depart.current = null;
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const pas: Record<string, number> = {
      ArrowUp: 0.02,
      ArrowRight: 0.02,
      ArrowDown: -0.02,
      ArrowLeft: -0.02,
      PageUp: 0.1,
      PageDown: -0.1,
    };
    let v: number | null = null;
    if (e.key in pas) v = store.get() + pas[e.key];
    else if (e.key === 'Home') v = 0;
    else if (e.key === 'End') v = 1;
    if (v === null) return;
    e.preventDefault();
    toucher();
    store.set(v);
  };

  const zone = (g.ring + g.ringW) * 1.15;
  const pc = (n: number, sur: number) => `${(n / sur) * 100}%`;

  return (
    <>
      <svg
        aria-hidden
        viewBox={`0 0 ${imageW} ${imageH}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`${ids}-g`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor={accent} />
            <stop offset="1" stopColor={accent2} />
          </linearGradient>
          <clipPath id={`${ids}-c`}>
            <circle cx={g.cx} cy={g.cy} r={g.body} />
          </clipPath>
        </defs>
        {/* L'anneau de la capture est recouvert, puis redessiné à la valeur courante */}
        <path
          d={arcPath(g.cx, g.cy, g.ring, 0, 1)}
          fill="none"
          stroke={background}
          strokeWidth={g.ringW + 4 * g.k}
          strokeLinecap="round"
        />
        <path
          d={arcPath(g.cx, g.cy, g.ring, 0, 1)}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={g.ringW}
          strokeLinecap="round"
        />
        <path
          ref={halo}
          fill="none"
          stroke={`url(#${ids}-g)`}
          strokeWidth={g.ringW + 10 * g.k}
          strokeLinecap="round"
          opacity="0.25"
        />
        <path
          ref={arcRef}
          fill="none"
          stroke={`url(#${ids}-g)`}
          strokeWidth={g.ringW}
          strokeLinecap="round"
        />
        {src && (
          <g clipPath={`url(#${ids}-c)`}>
            <g ref={corps}>
              <image href={src} x="0" y="0" width={imageW} height={imageH} preserveAspectRatio="none" />
            </g>
          </g>
        )}
      </svg>
      <div
        ref={zoneRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(spec.v0 * 100)}
        aria-valuetext={valueLabel(spec.v0, spec.bipolar, centre)}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        className="absolute cursor-grab touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold active:cursor-grabbing"
        style={{
          left: pc(g.cx - zone, imageW),
          top: pc(g.cy - zone, imageH),
          width: pc(zone * 2, imageW),
          height: pc(zone * 2, imageH),
        }}
      />
    </>
  );
}

/** Zone cliquable posée sur un bouton de la capture. */
function Bouton({
  r,
  nom,
  presse,
  indice,
  accent,
  onClick,
}: {
  r: Zone['r'];
  nom: string;
  presse?: boolean;
  /** Halo qui pulse tant que le visiteur n'a rien cliqué. */
  indice: boolean;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={nom}
      title={nom}
      aria-pressed={presse}
      onClick={onClick}
      className={`absolute z-20 rounded-md outline-none transition-shadow hover:shadow-[0_0_0_2px_var(--gk-a)] focus-visible:shadow-[0_0_0_2px_var(--gk-a)] ${
        indice ? 'animate-pulse shadow-[0_0_0_2px_var(--gk-a)]' : ''
      }`}
      style={
        {
          left: `${r[0]}%`,
          top: `${r[1]}%`,
          width: `${r[2] - r[0]}%`,
          height: `${r[3] - r[1]}%`,
          '--gk-a': `${accent}cc`,
        } as React.CSSProperties
      }
    />
  );
}
