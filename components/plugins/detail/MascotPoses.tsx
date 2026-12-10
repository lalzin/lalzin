'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { pluginImage, type MascotPose, type Plugin } from '@/lib/plugins';
import { useCalm } from './hooks';
import type { DetailText } from './text';

/** Poses affichées avant « Voir les n poses ». */
const PREMIERES = 12;

/**
 * Planche des poses de la mascotte : chaque pose arrive en cascade au
 * défilement et sautille au survol. Chargement différé (sous le pli).
 */
export default function MascotPoses({
  plugin,
  poses,
  tx,
}: {
  plugin: Plugin;
  poses: MascotPose[];
  tx: DetailText;
}) {
  const calm = useCalm();
  const [tout, setTout] = useState(false);
  const { accent, accent2 } = plugin.colors;
  const visibles = tout ? poses : poses.slice(0, PREMIERES);

  return (
    <div>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-6">
        {visibles.map((p, k) => (
          <motion.li
            key={p.file}
            initial={calm ? false : { opacity: 0, y: 26, scale: 0.9 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.55, delay: calm ? 0 : (k % 6) * 0.06, ease: [0.34, 1.3, 0.5, 1] }}
            className="group relative"
          >
            <div
              className="relative overflow-hidden rounded-2xl border border-cream/10 bg-cream/[0.03] p-2 transition-colors group-hover:border-cream/25"
              style={{ aspectRatio: '1 / 1' }}
            >
              {/* Projecteur aux couleurs du plugin, plus vif au survol */}
              <span
                aria-hidden
                className="absolute inset-0 opacity-30 transition-opacity duration-300 group-hover:opacity-70"
                style={{
                  background: `radial-gradient(60% 55% at 50% 60%, ${k % 2 ? accent2 : accent}55, transparent 70%)`,
                }}
              />
              <span
                className={`relative block h-full w-full ${
                  calm
                    ? ''
                    : 'transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:-rotate-3 group-hover:scale-105'
                }`}
              >
                <Image
                  src={pluginImage(plugin.slug, p.file)}
                  alt={`${plugin.mascot}, ${tx.pose} ${k + 1}`}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 30vw, (max-width: 1024px) 22vw, 170px"
                  className="object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)]"
                />
              </span>
            </div>
          </motion.li>
        ))}
      </ul>
      {poses.length > PREMIERES && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setTout((v) => !v)}
            aria-expanded={tout}
            className="rounded-full border border-cream/25 px-6 py-2.5 text-sm font-bold text-cream/85 transition-colors hover:border-gold hover:text-gold"
          >
            {tout ? tx.showLess : tx.showAll.replace('{n}', String(poses.length))}
          </button>
        </div>
      )}
    </div>
  );
}
