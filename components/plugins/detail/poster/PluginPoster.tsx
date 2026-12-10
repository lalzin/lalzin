'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import localFont from 'next/font/local';
import { motion, useAnimationControls, useInView, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useContent } from '@/components/providers/ContentProvider';
import { hasImage, imageSize, pluginImage, type Plugin } from '@/lib/plugins';
import { useCalm, usePageVisible } from '../hooks';
import { Prop, type Kind } from './props';

/** La police des titres des plugins (groove_core/assets, licence OFL jointe). */
const lilita = localFont({ src: '../../../../app/fonts/LilitaOne-Regular.ttf', display: 'swap' });

/**
 * Affiche animée du plugin : son univers, dans le style de son interface
 * (titre en Lilita One contourné, rayons de dessin animé, trame de points
 * comme sur le knob, mascotte, accessoires à son thème, presets en
 * étiquettes). Aucune fonction du plugin n'est simulée, aucun son.
 * Les calques glissent à des vitesses différentes au défilement ; la
 * mascotte saute quand on clique dessus.
 * Version calme : tout est posé, rien ne bouge seul.
 */

/** Accessoires de chaque plugin, répartis sur les emplacements ci-dessous. */
const THEMES: Record<string, Kind[]> = {
  'french-filter': ['eiffel', 'beret', 'note', 'sparkle'],
  'kick-lock': ['padlock', 'kick', 'lightning', 'star'],
  backwash: ['wave', 'drop', 'sparkle', 'wave'],
  crackle: ['vinyl', 'cassette', 'sparkle', 'vinyl'],
  'sing-it-back': ['mic', 'note', 'star', 'sparkle'],
  'head-spin': ['orbit', 'headphones', 'spiral', 'sparkle'],
  ballroom: ['discoball', 'sparkle', 'star', 'note'],
  'boogie-trio': ['sun', 'note', 'sparkle', 'star'],
  'daft-chunk': ['scissors', 'pads', 'star', 'sparkle'],
  'pew-pew': ['laser', 'ufo', 'star', 'sparkle'],
  slapper: ['bass', 'lightning', 'note', 'star'],
};
const DEFAUT: Kind[] = ['note', 'star', 'sparkle', 'lightning'];

/** Emplacements (en % de l'affiche) : x, y, largeur, rotation, profondeur. */
const PLACES = [
  { x: 4, y: 30, w: 13, r: -12, d: 0.5 },
  { x: 83, y: 26, w: 12, r: 10, d: 0.8 },
  { x: 9, y: 70, w: 11, r: 8, d: 0.35 },
  { x: 81, y: 64, w: 14, r: -8, d: 0.45 },
  { x: 25, y: 50, w: 6, r: 18, d: 1.1 },
  { x: 71, y: 47, w: 6, r: -20, d: 1.2 },
  { x: 33, y: 82, w: 5, r: 0, d: 0.9 },
  { x: 62, y: 84, w: 5, r: 14, d: 1 },
];

/** Étiquettes de presets : bord d'accroche, y (en %), rotation. À droite, accrochées au bord droit pour ne pas déborder. */
const ETIQUETTES: { gauche?: number; droite?: number; y: number; r: number }[] = [
  { gauche: 3, y: 50, r: -5 },
  { droite: 4, y: 86, r: 4 },
  { droite: 5, y: 8, r: 6 },
];

const TXT = {
  fr: { made: 'made by', clic: 'Clique sur la mascotte' },
  en: { made: 'made by', clic: 'Click the mascot' },
};

export default function PluginPoster({ plugin }: { plugin: Plugin }) {
  const { lang, t } = useContent();
  const tx = TXT[lang] ?? TXT.fr;
  const calm = useCalm();
  const visible = usePageVisible();
  const { accent, accent2, background } = plugin.colors;
  const kinds = THEMES[plugin.slug] ?? DEFAUT;
  const mascotte = hasImage(plugin.slug, 'mascot.webp');
  const [mW, mH] = imageSize(plugin.slug, 'mascot.webp');

  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.2 });
  const bouge = !calm && inView && visible;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });

  // La mascotte saute au clic, et des étincelles jaillissent.
  const saut = useAnimationControls();
  const [eclats, setEclats] = useState(0);
  const sauter = () => {
    setEclats((n) => n + 1);
    saut.start({
      y: [0, -46, 0, -12, 0],
      scaleY: [1, 1.08, 0.9, 1.03, 1],
      scaleX: [1, 0.94, 1.1, 0.98, 1],
      rotate: [0, -6, 4, 0, 0],
      transition: { duration: 0.9, ease: 'easeOut' },
    });
  };

  return (
    <div
      ref={ref}
      className="relative isolate aspect-[4/5] w-full select-none overflow-clip rounded-[1.5rem] border border-cream/10 sm:aspect-[16/10] lg:aspect-[16/8]"
      style={{ background: `radial-gradient(70% 90% at 50% 100%, ${background}, #120810 80%)` }}
    >
      {/* Trame de points, comme sur le knob des plugins */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage: `radial-gradient(circle, ${accent}2e 1.4px, transparent 1.6px)`,
          backgroundSize: '16px 16px',
          maskImage: 'radial-gradient(80% 70% at 50% 60%, #000, transparent)',
          WebkitMaskImage: 'radial-gradient(80% 70% at 50% 60%, #000, transparent)',
        }}
      />

      {/* Rayons de dessin animé derrière la mascotte */}
      <div
        aria-hidden
        className="absolute left-1/2 top-[72%] -z-10 aspect-square w-[170%] -translate-x-1/2 -translate-y-1/2 sm:w-[120%]"
        style={{
          maskImage: 'radial-gradient(closest-side, #000 20%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(closest-side, #000 20%, transparent 75%)',
        }}
      >
        <motion.div
          className="h-full w-full rounded-full"
          style={{
            background: `repeating-conic-gradient(from 0deg, ${accent}55 0deg 7.5deg, transparent 7.5deg 15deg)`,
          }}
          animate={bouge ? { rotate: 360 } : undefined}
          transition={{ duration: 90, ease: 'linear', repeat: Infinity }}
        />
      </div>

      {/* En-tête : GROOVE KNOBS, le nom en grand, l'accroche */}
      <Calque progres={scrollYProgress} profondeur={0.25} className="absolute inset-x-0 top-[5%] z-0 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.45em] text-cream/55 sm:text-xs">Groove Knobs</p>
        <h3
          className={`${lilita.className} mt-1 px-3 uppercase leading-[0.9] text-cream`}
          style={{
            fontSize: 'clamp(2.6rem, 9.5vw, 7.5rem)',
            WebkitTextStroke: '0.09em #17121a',
            paintOrder: 'stroke fill',
            textShadow: `0 0.07em 0 ${accent2}, 0 0.12em 0.25em rgba(0,0,0,0.6)`,
          }}
        >
          {plugin.name}
        </h3>
        <p className={`${lilita.className} mt-2 px-6 text-base sm:text-xl`} style={{ color: accent }}>
          {t(plugin.tagline)}
        </p>
      </Calque>

      {/* Accessoires à son thème */}
      {PLACES.map((p, i) => (
        <Calque
          key={i}
          progres={scrollYProgress}
          profondeur={p.d}
          className="absolute z-10"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%` }}
        >
          <motion.div
            animate={bouge ? { y: [0, -8, 0], rotate: [p.r, p.r + 6, p.r] } : { rotate: p.r }}
            transition={{ duration: 4 + (i % 3), repeat: Infinity, ease: 'easeInOut', delay: i * 0.4 }}
          >
            <Prop
              kind={kinds[i % kinds.length]}
              a={accent}
              b={accent2}
              className="h-auto w-full drop-shadow-[0_8px_10px_rgba(0,0,0,0.45)]"
            />
          </motion.div>
        </Calque>
      ))}

      {/* Presets en étiquettes, comme le bandeau de preset des plugins */}
      {plugin.presets.slice(0, ETIQUETTES.length).map((nom, i) => {
        const e = ETIQUETTES[i];
        return (
          <Calque
            key={nom}
            progres={scrollYProgress}
            profondeur={0.7}
            className={`absolute z-20 ${i === 2 ? 'hidden sm:block' : ''}`}
            style={{ left: e.gauche != null ? `${e.gauche}%` : undefined, right: e.droite != null ? `${e.droite}%` : undefined, top: `${e.y}%` }}
          >
            <span
              className={`${lilita.className} flex items-center gap-1.5 whitespace-nowrap rounded-lg border-[3px] border-[#17121a] bg-cream px-2.5 py-1 text-xs text-[#17121a] shadow-[0_5px_0_#17121a] sm:text-base`}
              style={{ transform: `rotate(${e.r}deg)` }}
            >
              <span aria-hidden style={{ color: accent }}>◀</span>
              {nom}
              <span aria-hidden style={{ color: accent2 }}>▶</span>
            </span>
          </Calque>
        );
      })}

      {/* La mascotte, au centre, qui saute au clic */}
      {mascotte && (
        <div className="absolute bottom-[3%] left-1/2 z-30 h-[52%] -translate-x-1/2 sm:h-[55%]">
          <motion.div
            className="h-full"
            animate={bouge ? { y: [0, -10, 0], rotate: [-2, 2, -2] } : undefined}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <motion.button
              type="button"
              onClick={sauter}
              animate={saut}
              aria-label={tx.clic}
              title={tx.clic}
              className="block h-full origin-bottom cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <Image
                src={pluginImage(plugin.slug, 'mascot.webp')}
                alt=""
                width={mW}
                height={mH}
                sizes="(max-width: 640px) 52vw, 340px"
                className="h-full w-auto max-w-none drop-shadow-[0_18px_22px_rgba(0,0,0,0.6)]"
              />
            </motion.button>
          </motion.div>
          {/* Étincelles du saut */}
          {eclats > 0 &&
            Array.from({ length: 7 }, (_, k) => {
              const ang = (-160 + k * 23) * (Math.PI / 180);
              return (
                <motion.span
                  key={`${eclats}-${k}`}
                  aria-hidden
                  className="pointer-events-none absolute left-1/2 top-1/3 w-[18%]"
                  initial={{ x: '-50%', y: 0, scale: 0.3, opacity: 1 }}
                  animate={{
                    x: `calc(-50% + ${Math.cos(ang) * 140}%)`,
                    y: `${Math.sin(ang) * 260}%`,
                    scale: 1,
                    opacity: 0,
                  }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                >
                  <Prop kind={k % 2 ? 'sparkle' : 'star'} a={accent} b={k % 3 ? accent2 : accent} className="h-auto w-full" />
                </motion.span>
              );
            })}
        </div>
      )}

      {/* Signature, comme sur les visuels des plugins */}
      <div className="absolute bottom-[4%] left-[4%] z-20 leading-none">
        <span className="block text-[10px] font-semibold text-cream/55 sm:text-xs">{tx.made}</span>
        <span className={`${lilita.className} text-lg tracking-[0.12em] sm:text-2xl`} style={{ color: accent }}>
          LALZIN
        </span>
      </div>
    </div>
  );
}

/** Un calque qui glisse au défilement, d'autant plus qu'il est « proche ». */
function Calque({
  progres,
  profondeur,
  className,
  style,
  children,
}: {
  progres: MotionValue<number>;
  profondeur: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const calm = useCalm();
  const y = useTransform(progres, [0, 1], [70 * profondeur, -70 * profondeur]);
  return (
    <motion.div className={className} style={{ ...style, y: calm ? 0 : y }}>
      {children}
    </motion.div>
  );
}
