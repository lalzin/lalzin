'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import { heroIsLandscape, imageSize, pluginImage, type Plugin, type UIState } from '@/lib/plugins';
import { useCalm, usePageVisible } from './hooks';
import type { DetailText } from './text';

/** Temps passé sur chaque point fort pendant le défilement automatique. */
const STEP_MS = 4800;

/**
 * Les points forts en chaîne : la liste numérotée (01 / NN) à gauche, une
 * grande vue de l'interface à droite. Chaque point fort montre un écran
 * (les écrans tournent s'il y en a moins que de points forts).
 * Défilement automatique avec barre d'avancement, en pause au survol, arrêté
 * au premier clic. Mobile : pastilles horizontales au-dessus de l'image.
 */
export default function FeatureChain({
  plugin,
  features,
  screens,
  dx,
}: {
  plugin: Plugin;
  features: string[];
  screens: UIState[];
  dx: DetailText;
}) {
  const { t } = useContent();
  const calm = useCalm();
  const visible = usePageVisible();
  const ref = useRef<HTMLDivElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const [survol, setSurvol] = useState(false);

  const { accent, accent2 } = plugin.colors;
  const paysage = heroIsLandscape(plugin.slug);
  const [heroW, heroH] = imageSize(plugin.slug, 'ui-hero.webp');
  const n = features.length;
  const joue = auto && !calm && inView && visible && !survol && n > 1;
  const ecran = screens.length ? screens[i % screens.length] : null;
  const num = (k: number) => String(k + 1).padStart(2, '0');

  useEffect(() => {
    if (!joue) return;
    const id = window.setTimeout(() => setI((x) => (x + 1) % n), STEP_MS);
    return () => window.clearTimeout(id);
  }, [joue, i, n]);

  // Mobile : la pastille active reste visible dans la rangée défilante.
  useEffect(() => {
    const row = pills.current;
    const el = row?.querySelector<HTMLElement>(`[data-k="${i}"]`);
    if (row && el && row.scrollWidth > row.clientWidth) {
      row.scrollTo({
        left: el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2,
        behavior: calm ? 'auto' : 'smooth',
      });
    }
  }, [i, calm]);

  const choisir = (k: number) => {
    setAuto(false);
    setI(k);
  };

  const barre = (k: number) =>
    k === i && joue ? (
      <span
        key={`p-${i}`}
        aria-hidden
        className="gk-progress absolute bottom-0 left-0 h-[3px] w-full"
        style={
          {
            background: `linear-gradient(90deg, ${accent}, ${accent2})`,
            '--gk-step': `${STEP_MS}ms`,
          } as React.CSSProperties
        }
      />
    ) : null;

  return (
    <div
      ref={ref}
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
      className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-12"
    >
      {/* ── Liste (ordinateur) ─────────────────────────────── */}
      <ol className="hidden space-y-2 lg:block">
        {features.map((f, k) => {
          const actif = k === i;
          return (
            <li key={f}>
              <button
                type="button"
                onClick={() => choisir(k)}
                aria-current={actif ? 'step' : undefined}
                className={`group relative flex w-full items-baseline gap-4 overflow-hidden rounded-2xl border px-5 py-4 text-left transition-colors ${
                  actif ? 'bg-cream/[0.07]' : 'border-transparent hover:bg-cream/[0.04]'
                }`}
                style={actif ? { borderColor: `${accent}88` } : undefined}
              >
                <span
                  className="font-display text-sm font-bold tabular-nums"
                  style={{ color: actif ? accent : 'rgba(245,232,207,0.35)' }}
                >
                  {num(k)}
                  <span className="text-cream/30">/{String(n).padStart(2, '0')}</span>
                </span>
                <span
                  className={`text-base leading-snug transition-colors ${
                    actif ? 'font-semibold text-cream' : 'text-cream/55 group-hover:text-cream/80'
                  }`}
                >
                  {f}
                </span>
                {barre(k)}
              </button>
            </li>
          );
        })}
      </ol>

      {/* ── Pastilles (mobile et tablette) ─────────────────── */}
      <div className="lg:hidden">
        <div ref={pills} className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-2 [scrollbar-width:none]">
          {features.map((f, k) => {
            const actif = k === i;
            return (
              <button
                key={f}
                data-k={k}
                type="button"
                onClick={() => choisir(k)}
                aria-current={actif ? 'step' : undefined}
                aria-label={f}
                className={`relative flex-none overflow-hidden rounded-full border px-4 py-2 text-sm font-bold tabular-nums transition-colors ${
                  actif ? 'text-night' : 'border-cream/15 text-cream/60'
                }`}
                style={
                  actif
                    ? {
                        background: `linear-gradient(90deg, ${accent}, ${accent2})`,
                        borderColor: 'transparent',
                      }
                    : undefined
                }
              >
                {num(k)}
              </button>
            );
          })}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={i}
            initial={calm ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={calm ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="mt-4 min-h-[3.5rem] font-display text-xl font-bold leading-snug text-cream"
            aria-live="polite"
          >
            {features[i]}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* ── Grande vue de l'interface ──────────────────────── */}
      {ecran && (
        <div className="relative mx-auto w-full" style={{ maxWidth: paysage ? 720 : 440 }}>
          <div
            aria-hidden
            className="absolute -inset-8 -z-10 rounded-full opacity-35 blur-3xl"
            style={{ background: `radial-gradient(circle at 50% 45%, ${accent}, transparent 65%)` }}
          />
          <div
            className="relative overflow-hidden rounded-[1.4rem] border border-cream/15 bg-night-deep shadow-[0_30px_60px_-20px_rgba(0,0,0,0.75)]"
            style={{ aspectRatio: `${heroW} / ${heroH}` }}
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={`${ecran.file}-${i}`}
                className="absolute inset-0"
                initial={{ opacity: 0, scale: calm ? 1 : 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: calm ? 0 : 0.6, ease: [0.25, 1, 0.4, 1] }}
              >
                <Image
                  src={pluginImage(plugin.slug, ecran.file)}
                  alt={`${plugin.name}, ${t(ecran.label)}`}
                  width={ecran.width}
                  height={ecran.height}
                  sizes={paysage ? '(max-width: 768px) 92vw, 720px' : '(max-width: 640px) 92vw, 440px'}
                  className="h-full w-full object-contain"
                />
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-cream/50">{t(ecran.label)}</p>
            {!calm && n > 1 && (
              <button
                type="button"
                onClick={() => setAuto((a) => !a)}
                aria-label={auto ? dx.chainPause : dx.chainPlay}
                aria-pressed={auto}
                className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-cream/20 text-cream/70 transition-colors hover:border-gold hover:text-gold"
              >
                {auto ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden />
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
