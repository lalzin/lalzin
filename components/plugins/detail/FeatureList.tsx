'use client';

import { motion } from 'framer-motion';
import type { Plugin } from '@/lib/plugins';
import { useCalm } from './hooks';

/**
 * Les points forts : des cartes numérotées, en deux colonnes. Pas de
 * captures (elles ne correspondaient pas au texte), pas de défilement.
 */
export default function FeatureList({ plugin, features }: { plugin: Plugin; features: string[] }) {
  const calm = useCalm();
  const { accent, accent2 } = plugin.colors;
  return (
    <ol className="grid gap-4 md:grid-cols-2">
      {features.map((f, k) => (
        <motion.li
          key={f}
          initial={calm ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.5, delay: calm ? 0 : (k % 2) * 0.08 }}
          className="flex items-start gap-4 rounded-[1.5rem] border border-cream/10 bg-cream/[0.04] p-5 sm:p-6"
        >
          <span
            className="flex h-10 w-10 flex-none items-center justify-center rounded-full font-display text-sm font-bold text-night"
            style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }}
          >
            {String(k + 1).padStart(2, '0')}
          </span>
          <p className="pt-1.5 text-base leading-relaxed text-cream/85">{f}</p>
        </motion.li>
      ))}
    </ol>
  );
}
