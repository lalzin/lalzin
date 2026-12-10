'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  AnimatePresence,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { heroIsLandscape, imageSize, pluginImage, type MascotPose, type Plugin } from '@/lib/plugins';
import { useCalm, useFinePointer, usePageVisible } from './hooks';
import { DialRing, GrooveMeter } from './Motifs';
import type { DetailText } from './text';

/** Durée d'une pose de la mascotte dans le hero. */
const POSE_MS = 2600;

type Props = {
  plugin: Plugin;
  poses: MascotPose[];
  hasHero: boolean;
  hasMascot: boolean;
  tx: DetailText;
};

/**
 * Hero visuel d'un plugin : la fenêtre flotte en perspective et s'incline
 * vers le pointeur (souris seulement), un reflet suit le curseur, un anneau
 * gradué tourne derrière, et la mascotte enchaîne ses poses à côté de la
 * fenêtre (sans recouvrir l'interface en portrait). Un clic sur la mascotte
 * passe à la pose suivante.
 * Avec prefers-reduced-motion : fenêtre droite, mascotte fixe, rien ne bouge.
 */
export default function PluginStage({ plugin, poses, hasHero, hasMascot, tx }: Props) {
  const calm = useCalm();
  const fine = useFinePointer();
  const visible = usePageVisible();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.2 });

  const { accent, accent2 } = plugin.colors;
  const paysage = heroIsLandscape(plugin.slug);
  const [heroW, heroH] = imageSize(plugin.slug, 'ui-hero.webp');

  /* ── Inclinaison vers le pointeur ───────────────────────────────── */
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const ressort = { stiffness: 110, damping: 16, mass: 0.6 };
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), ressort);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), ressort);
  const gx = useSpring(useTransform(mx, [-0.5, 0.5], [15, 85]), ressort);
  const gy = useSpring(useTransform(my, [-0.5, 0.5], [10, 90]), ressort);
  const reflet = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,0.16), transparent 48%)`;
  const incline = fine && !calm;

  const bouge = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!incline || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const repos = () => {
    mx.set(0);
    my.set(0);
  };

  /* ── Mascotte : mascot.webp puis les poses ─────────────────────── */
  const images: MascotPose[] = [];
  if (hasMascot) {
    const [w, h] = imageSize(plugin.slug, 'mascot.webp');
    images.push({ file: 'mascot.webp', width: w, height: h });
  }
  images.push(...poses);
  const [pose, setPose] = useState(0);
  const enchaine = !calm && inView && visible && images.length > 1;

  useEffect(() => {
    if (!enchaine) return;
    const id = window.setInterval(() => setPose((p) => (p + 1) % images.length), POSE_MS);
    return () => window.clearInterval(id);
  }, [enchaine, images.length]);

  // Version calme : la pose de référence, immobile.
  const courante = images[calm ? 0 : pose];
  const suivante = images.length > 1 ? images[(pose + 1) % images.length] : null;
  const ratioMascotte = images[0] ? `${images[0].width} / ${images[0].height}` : '1 / 1';

  const mascotte = courante && (
    <motion.button
      type="button"
      onClick={() => images.length > 1 && setPose((p) => (p + 1) % images.length)}
      aria-label={tx.nextPose}
      whileTap={calm ? undefined : { scale: 0.9, rotate: -6 }}
      whileHover={calm ? undefined : { scale: 1.06 }}
      className={`absolute z-20 block cursor-pointer rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
        paysage
          ? '-bottom-[14%] -right-[1%] w-[28%] sm:w-[25%]'
          : '-bottom-[2%] -right-[5%] w-[38%]'
      }`}
      initial={calm ? false : { opacity: 0, y: 20, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay: 0.35, ease: [0.34, 1.3, 0.5, 1] }}
    >
      {/* Ombre au sol */}
      <span
        aria-hidden
        className="absolute -bottom-1 left-1/2 h-[10%] w-[70%] -translate-x-1/2 rounded-[50%] bg-black/50 blur-md"
      />
      <span className={`relative block ${calm ? '' : 'gk-float'}`} style={{ aspectRatio: ratioMascotte }}>
        <AnimatePresence initial={false}>
          <motion.span
            key={courante.file}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 0.92, y: 6, rotate: -3 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.35, ease: [0.34, 1.3, 0.5, 1] }}
          >
            <Image
              src={pluginImage(plugin.slug, courante.file)}
              alt={plugin.mascot}
              fill
              priority={courante.file === 'mascot.webp'}
              sizes="(max-width: 640px) 34vw, 210px"
              className="object-contain object-bottom drop-shadow-[0_16px_24px_rgba(0,0,0,0.55)]"
            />
          </motion.span>
        </AnimatePresence>
        {/* Pose suivante chargée d'avance, invisible */}
        {enchaine && suivante && (
          <Image
            src={pluginImage(plugin.slug, suivante.file)}
            alt=""
            aria-hidden
            fill
            loading="eager"
            sizes="(max-width: 640px) 34vw, 210px"
            className="pointer-events-none object-contain opacity-0"
          />
        )}
      </span>
    </motion.button>
  );

  return (
    <div
      ref={ref}
      onPointerMove={bouge}
      onPointerLeave={repos}
      className={`relative w-full ${paysage ? 'mb-8 max-w-[700px] sm:mb-16' : 'max-w-[540px]'}`}
      style={{ perspective: 1400 }}
    >
      {/* Lumières aux couleurs du plugin */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-10 -z-10 opacity-60 blur-3xl"
        style={{
          background: `radial-gradient(45% 45% at 35% 40%, ${accent}, transparent 70%), radial-gradient(40% 40% at 75% 70%, ${accent2}, transparent 70%)`,
        }}
      />
      <div
        aria-hidden
        className={`pointer-events-none absolute -z-10 aspect-square ${
          paysage ? 'left-1/2 top-1/2 w-[78%]' : 'left-[37%] top-1/2 w-[110%] sm:left-[35%]'
        } -translate-x-1/2 -translate-y-1/2`}
      >
        <DialRing
          color={accent}
          color2={accent2}
          className={`h-full w-full ${calm ? '' : 'animate-spin-slow'}`}
        />
      </div>

      {/* Fenêtre du plugin */}
      {hasHero ? (
        <div className={`relative ${paysage ? 'w-full' : 'w-[70%] sm:w-[66%]'} ${calm ? '' : 'gk-float'}`}>
          <motion.div
            // Pas de fondu : la fenêtre est l'image principale (LCP), visible sans JS.
            initial={calm ? false : { y: 30, rotateX: 14 }}
            animate={{ y: 0, rotateX: 0 }}
            transition={{ duration: 0.8, ease: [0.34, 1.3, 0.5, 1] }}
          >
            <motion.div
              style={incline ? { rotateX, rotateY, transformStyle: 'preserve-3d' } : undefined}
              className="relative overflow-hidden rounded-[1.4rem] border border-cream/15"
            >
              <div
                aria-hidden
                className="absolute inset-0 -z-10"
                style={{ boxShadow: `0 40px 90px -30px ${accent}` }}
              />
              <Image
                src={pluginImage(plugin.slug, 'ui-hero.webp')}
                alt={`${plugin.name}, ${tx.interfaceAlt}`}
                width={heroW}
                height={heroH}
                priority
                sizes={paysage ? '(max-width: 768px) 92vw, 700px' : '(max-width: 640px) 70vw, 380px'}
                className="block h-auto w-full"
              />
              {incline && (
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{ background: reflet }}
                />
              )}
            </motion.div>
          </motion.div>
          {/* Reflet au sol */}
          <div
            aria-hidden
            className="absolute -bottom-6 left-[8%] right-[8%] h-8 rounded-[50%] blur-2xl"
            style={{ background: accent, opacity: 0.35 }}
          />
        </div>
      ) : (
        hasMascot && <div className={paysage ? 'aspect-[4/3] w-full' : 'aspect-[420/520] w-[74%]'} />
      )}

      {mascotte}

      {/* Vumètre sous la fenêtre */}
      <GrooveMeter
        from={accent}
        to={accent2}
        seed={plugin.slug.length}
        bars={paysage ? 40 : 30}
        className={`mt-10 h-8 ${paysage ? 'w-[72%]' : 'w-[66%]'} opacity-80`}
      />
    </div>
  );
}
