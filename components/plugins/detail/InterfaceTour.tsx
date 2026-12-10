'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { heroIsLandscape, imageSize, pluginImage, type Plugin, type UIState } from '@/lib/plugins';
import { useContent } from '@/components/providers/ContentProvider';
import { useCalm, usePageVisible } from './hooks';
import type { DetailText } from './text';

/** Temps passé sur chaque écran pendant la visite automatique. */
const STEP_MS = 5200;

/**
 * Points de zoom successifs (transform-origin) : la caméra glisse
 * doucement vers une zone différente à chaque écran, sans rien prétendre
 * de ce qu'elle montre — la légende décrit l'écran entier.
 */
const FOYERS = ['50% 40%', '40% 60%', '60% 55%', '45% 45%', '58% 38%', '42% 62%', '52% 50%'];

/**
 * Visite de l'interface : les écrans du plugin (galerie de plugins.json,
 * ou ui-*.webp trouvés au build) défilent comme un diaporama piloté.
 * - fondu + léger zoom vers un point différent à chaque écran ;
 * - lecture automatique tant que la section est visible, arrêtée au premier
 *   choix du visiteur (bouton, liste, flèches du clavier) ;
 * - version calme : pas de lecture automatique ni de zoom.
 */
export default function InterfaceTour({
  plugin,
  steps,
  tx,
}: {
  plugin: Plugin;
  steps: UIState[];
  tx: DetailText;
}) {
  const { t } = useContent();
  const calm = useCalm();
  const visible = usePageVisible();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const [survol, setSurvol] = useState(false);

  const { accent, accent2 } = plugin.colors;
  const paysage = heroIsLandscape(plugin.slug);
  const [heroW, heroH] = imageSize(plugin.slug, 'ui-hero.webp');
  const n = steps.length;
  const joue = auto && !calm && inView && visible && !survol && n > 1;

  useEffect(() => {
    if (!joue) return;
    const id = window.setTimeout(() => setI((x) => (x + 1) % n), STEP_MS);
    return () => window.clearTimeout(id);
  }, [joue, i, n]);

  const choisir = (k: number) => {
    setAuto(false);
    setI(((k % n) + n) % n);
  };

  const clavier = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      choisir(i + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      choisir(i - 1);
    }
  };

  const etape = steps[i];

  return (
    <div
      ref={ref}
      className={`grid items-center gap-8 ${paysage ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]' : 'md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12'}`}
    >
      {/* ── Écran ───────────────────────────────────────────────── */}
      <div
        className="relative mx-auto w-full"
        style={{ maxWidth: paysage ? 760 : 420 }}
        onMouseEnter={() => setSurvol(true)}
        onMouseLeave={() => setSurvol(false)}
      >
        <div
          aria-hidden
          className="absolute -inset-6 -z-10 rounded-full opacity-40 blur-3xl"
          style={{ background: `radial-gradient(circle at 50% 45%, ${accent}, transparent 65%)` }}
        />
        <div
          className="relative overflow-hidden rounded-[1.4rem] border border-cream/15 bg-night-deep shadow-[0_30px_60px_-20px_rgba(0,0,0,0.75)]"
          style={{ aspectRatio: `${heroW} / ${heroH}` }}
          role="group"
          aria-roledescription="carousel"
          aria-label={`${plugin.name}, ${tx.tourTitle}`}
        >
          <AnimatePresence initial={false}>
            <motion.div
              key={etape.file}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: calm ? 0 : 0.55 }}
            >
              <motion.div
                className="h-full w-full"
                style={{ transformOrigin: FOYERS[i % FOYERS.length] }}
                initial={{ scale: 1 }}
                animate={{ scale: calm ? 1 : 1.035 }}
                transition={{ duration: STEP_MS / 1000 + 0.8, ease: 'easeInOut' }}
              >
                <Image
                  src={pluginImage(plugin.slug, etape.file)}
                  alt={`${plugin.name}, ${t(etape.label)}`}
                  width={etape.width}
                  height={etape.height}
                  sizes={paysage ? '(max-width: 768px) 92vw, 760px' : '(max-width: 640px) 92vw, 420px'}
                  className="h-full w-full object-contain"
                />
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Flèches et lecture */}
        {n > 1 && (
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => choisir(i - 1)}
              aria-label={tx.prev}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors hover:border-gold hover:text-gold"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            {/* Points (mobile : la liste est cachée) */}
            <div className="flex items-center gap-1.5 md:hidden">
              {steps.map((s, k) => (
                <button
                  key={s.file}
                  type="button"
                  onClick={() => choisir(k)}
                  aria-label={`${tx.screen} ${k + 1}`}
                  aria-current={k === i ? 'step' : undefined}
                  className="flex h-6 items-center"
                >
                  <span
                    className="block h-1.5 rounded-full transition-all duration-300"
                    style={{
                      width: k === i ? 18 : 6,
                      background: k === i ? accent : 'rgba(245,232,207,0.25)',
                    }}
                  />
                </button>
              ))}
            </div>
            {!calm && (
              <button
                type="button"
                onClick={() => setAuto((a) => !a)}
                aria-label={auto ? tx.autoplayOn : tx.autoplayOff}
                aria-pressed={auto}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors hover:border-gold hover:text-gold"
              >
                {auto ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              </button>
            )}
            <button
              type="button"
              onClick={() => choisir(i + 1)}
              aria-label={tx.next}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors hover:border-gold hover:text-gold"
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {/* ── Légende de l'écran affiché, puis la liste ───────────── */}
      <div className="min-w-0">
        <div className="relative min-h-[7.5rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={etape.file}
              initial={calm ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={calm ? undefined : { opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <span className="text-xs font-bold uppercase tracking-[0.25em] text-cream/45">
                {tx.screen}{' '}
                <span
                  className="bg-clip-text font-display text-4xl text-transparent"
                  style={{ backgroundImage: `linear-gradient(135deg, ${accent}, ${accent2})` }}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>{' '}
                / {String(n).padStart(2, '0')}
              </span>
              <p className="mt-2 font-display text-xl font-bold leading-snug text-cream sm:text-2xl">
                {t(etape.label)}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
        <ol className="mt-6 hidden space-y-2 md:block" onKeyDown={clavier}>
          {steps.map((s, k) => {
            const actif = k === i;
            return (
              <li key={s.file}>
                <button
                  type="button"
                  onClick={() => choisir(k)}
                  aria-current={actif ? 'step' : undefined}
                  className={`group relative flex w-full items-start gap-3.5 overflow-hidden rounded-2xl border px-4 py-3 text-left transition-colors ${
                    actif ? 'bg-cream/[0.08]' : 'border-cream/10 bg-cream/[0.02] hover:bg-cream/[0.05]'
                  }`}
                  style={actif ? { borderColor: `${accent}99` } : undefined}
                >
                  <span
                    className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold transition-colors"
                    style={
                      actif
                        ? { background: `linear-gradient(135deg, ${accent}, ${accent2})`, color: '#160912' }
                        : { background: 'rgba(245,232,207,0.08)', color: 'rgba(245,232,207,0.6)' }
                    }
                  >
                    {k + 1}
                  </span>
                  <span
                    className={`text-sm leading-relaxed ${actif ? 'text-cream' : 'text-cream/60 group-hover:text-cream/80'}`}
                  >
                    {t(s.label)}
                  </span>
                  {/* Avancement de la visite automatique */}
                  {actif && joue && (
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
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
