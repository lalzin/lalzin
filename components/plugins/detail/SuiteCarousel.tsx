'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useInView } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, pluginImage, type Plugin } from '@/lib/plugins';
import { useCalm, usePageVisible } from './hooks';
import type { DetailText } from './text';

const AUTO_MS = 4200;

/**
 * Les autres plugins publiés en carrousel : la carte du centre en grand,
 * ses voisines plus petites et estompées. Un clic sur une voisine l'amène
 * au centre ; la carte du centre mène à la page du plugin. Avance seul
 * tant qu'il est visible et qu'on ne le survole pas (pas en version calme).
 */
export default function SuiteCarousel({ plugins, dx }: { plugins: Plugin[]; dx: DetailText }) {
  const { t, ui } = useContent();
  const tx = ui.plugins;
  const calm = useCalm();
  const visible = usePageVisible();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const [c, setC] = useState(0);
  const [survol, setSurvol] = useState(false);
  const [auto, setAuto] = useState(true);
  const n = plugins.length;

  useEffect(() => {
    if (!auto || calm || !inView || !visible || survol || n < 2) return;
    const id = window.setTimeout(() => setC((x) => (x + 1) % n), AUTO_MS);
    return () => window.clearTimeout(id);
  }, [auto, calm, inView, visible, survol, c, n]);

  if (!n) return null;
  const aller = (k: number) => {
    setAuto(false);
    setC(((k % n) + n) % n);
  };

  /** Écart circulaire à la carte du centre. */
  const ecart = (k: number) => {
    let d = k - c;
    if (n > 2) {
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
    }
    return d;
  };

  return (
    <div
      ref={ref}
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
      className="relative"
    >
      <div
        className="relative h-[25rem] overflow-hidden sm:h-[27rem]"
        style={{ ['--gk-pas' as string]: 'min(62vw, 270px)' }}
      >
        {plugins.map((p, k) => {
          const d = ecart(k);
          const loin = Math.abs(d);
          const centre = d === 0;
          const cache = loin > 2;
          const { accent, accent2 } = p.colors;
          const carte = (
            <>
              <div
                className="relative mx-auto aspect-[4/5] w-full overflow-hidden rounded-[1.25rem] border border-cream/12"
                style={{
                  background: `radial-gradient(circle at 50% 35%, ${accent}55, transparent 70%), #160912`,
                }}
              >
                {hasImage(p.slug, 'ui-hero.webp') && (
                  <Image
                    src={pluginImage(p.slug, 'ui-hero.webp')}
                    alt=""
                    fill
                    loading="lazy"
                    sizes="260px"
                    className="object-contain p-3"
                  />
                )}
              </div>
              <div className="mt-3 text-center">
                <span
                  className="text-[10px] font-bold uppercase tracking-[0.22em]"
                  style={{ color: p.type === 'instrument' ? accent2 : accent }}
                >
                  {p.type === 'instrument' ? tx.instrument : tx.effect}
                </span>
                <p className="font-display text-xl font-bold text-cream">{p.name}</p>
                {centre && <p className="mt-0.5 line-clamp-1 text-xs text-cream/55">{t(p.tagline)}</p>}
              </div>
            </>
          );
          return (
            <div
              key={p.slug}
              aria-hidden={cache || undefined}
              className="absolute left-1/2 top-0 w-[min(58vw,240px)] transition-[transform,opacity] duration-500 ease-out"
              style={{
                transform: `translateX(calc(-50% + ${d} * var(--gk-pas))) scale(${centre ? 1 : 0.78})`,
                opacity: centre ? 1 : loin === 1 ? 0.5 : 0,
                zIndex: 10 - loin,
                pointerEvents: cache ? 'none' : undefined,
              }}
            >
              {centre ? (
                <Link
                  href={`/plugins/${p.slug}`}
                  aria-label={`${dx.seePlugin} : ${p.name}`}
                  className="block rounded-[1.25rem] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  {carte}
                </Link>
              ) : (
                <button
                  type="button"
                  tabIndex={cache ? -1 : 0}
                  onClick={() => aller(k)}
                  aria-label={p.name}
                  className="block w-full rounded-[1.25rem] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  {carte}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {n > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => aller(c - 1)}
            aria-label={dx.prev}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors hover:border-gold hover:text-gold"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <Link
            href={`/plugins/${plugins[c].slug}`}
            className="rounded-full border border-cream/20 px-5 py-2 text-sm font-bold text-cream/85 transition-colors hover:border-gold hover:text-gold"
          >
            {dx.seePlugin}
          </Link>
          <button
            type="button"
            onClick={() => aller(c + 1)}
            aria-label={dx.next}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors hover:border-gold hover:text-gold"
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
