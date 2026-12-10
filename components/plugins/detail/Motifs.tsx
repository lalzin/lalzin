'use client';

import { useId } from 'react';
import { motion } from 'framer-motion';

/**
 * Motifs décoratifs aux couleurs du plugin, en SVG / CSS pur :
 * un vumètre qui danse et un knob qui tourne jusqu'à sa valeur.
 * Tous sont aria-hidden et figés quand le visiteur réduit les animations
 * (règles .gk-* de globals.css).
 */

/**
 * Valeurs pseudo-aléatoires stables, en arithmétique entière : identiques
 * au rendu serveur et dans le navigateur (Math.sin diffère d'un moteur à
 * l'autre et casse l'hydratation). Arrondies au millième.
 */
const alea = (i: number, graine: number) => {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(graine + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
};

export function GrooveMeter({
  bars = 28,
  from,
  to,
  className = '',
  seed = 1,
}: {
  bars?: number;
  from: string;
  to: string;
  className?: string;
  seed?: number;
}) {
  return (
    <div aria-hidden className={`flex items-end gap-[3px] ${className}`}>
      {Array.from({ length: bars }, (_, i) => {
        const r = alea(i, seed);
        return (
          <span
            key={i}
            className="gk-meter-bar block h-full flex-1 rounded-full"
            style={
              {
                background: `linear-gradient(to top, ${from}, ${to})`,
                opacity: 0.35 + r * 0.5,
                transform: `scaleY(${0.25 + r * 0.5})`,
                '--gk-d': `${0.7 + r * 0.9}s`,
                '--gk-delay': `${-r * 2}s`,
                '--gk-peak': `${0.55 + alea(i + 7, seed) * 0.45}`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

/**
 * Petit knob : l'arc se remplit et l'index tourne jusqu'à `value` (0 à 1)
 * quand il entre à l'écran.
 */
export function KnobMotif({
  value,
  color,
  track = 'rgba(245,232,207,0.2)',
  size = 52,
  calm = false,
}: {
  value: number;
  color: string;
  track?: string;
  size?: number;
  calm?: boolean;
}) {
  // Course de 270°, de -135° à +135°.
  const r = 15;
  const tour = 2 * Math.PI * r;
  const course = tour * 0.75;
  const angle = -135 + 270 * value;

  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 40 40" className="flex-none">
      <g transform="rotate(135 20 20)">
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={track}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${course} ${tour}`}
        />
        <motion.circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={`${course} ${tour}`}
          initial={{ strokeDashoffset: calm ? course * (1 - value) : course }}
          whileInView={{ strokeDashoffset: course * (1 - value) }}
          viewport={{ once: true, amount: 0.8 }}
          transition={{ duration: calm ? 0 : 1.1, ease: [0.34, 1.3, 0.5, 1] }}
        />
      </g>
      <circle cx="20" cy="20" r="10" fill="#160912" stroke="rgba(245,232,207,0.18)" />
      <motion.g
        style={{ originX: '20px', originY: '20px' }}
        initial={{ rotate: calm ? angle : -135 }}
        whileInView={{ rotate: angle }}
        viewport={{ once: true, amount: 0.8 }}
        transition={{ duration: calm ? 0 : 1.1, ease: [0.34, 1.3, 0.5, 1] }}
      >
        <line x1="20" y1="20" x2="20" y2="12.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      </motion.g>
    </svg>
  );
}

/** Anneau gradué qui tourne lentement derrière la fenêtre du plugin. */
export function DialRing({
  color,
  color2,
  className = '',
}: {
  color: string;
  color2: string;
  className?: string;
}) {
  const ticks = 60;
  const id = `gk-ring-${useId().replace(/:/g, '')}`;
  return (
    <svg aria-hidden viewBox="0 0 200 200" className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={color2} />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="92" fill="none" stroke={`url(#${id})`} strokeWidth="1.2" opacity="0.55" />
      <circle
        cx="100"
        cy="100"
        r="72"
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="0.8"
        strokeDasharray="2 6"
        opacity="0.5"
      />
      {Array.from({ length: ticks }, (_, i) => {
        const long = i % 5 === 0;
        return (
          <line
            key={i}
            x1="100"
            y1={long ? 2 : 4}
            x2="100"
            y2={long ? 13 : 9}
            stroke={`url(#${id})`}
            strokeWidth={long ? 1.6 : 0.9}
            opacity={long ? 0.8 : 0.45}
            transform={`rotate(${(360 / ticks) * i} 100 100)`}
          />
        );
      })}
    </svg>
  );
}
