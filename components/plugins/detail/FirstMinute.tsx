'use client';

import Image from 'next/image';
import { motion } from 'framer-motion';
import { hasImage, imageSize, pluginImage, type Plugin } from '@/lib/plugins';
import { KNOBS, knobGeometry } from './knobs';
import { useCalm } from './hooks';
import { fill, type DetailText } from './text';

type Etape = { titre: string; texte: string; file: string; zoom: number; origine: string };

/**
 * « Ta première minute » : trois cartes numérotées (charger, tourner le
 * knob ou jouer, choisir un preset), chacune avec un gros plan de
 * l'interface, recadré dans ui-hero@3x (ou ui-hero) par zoom CSS.
 * Les textes viennent des données du plugin (usage, premier point fort,
 * presets) : rien d'inventé.
 */
export default function FirstMinute({
  plugin,
  features,
  usage,
  dx,
}: {
  plugin: Plugin;
  features: string[];
  usage?: string;
  dx: DetailText;
}) {
  const calm = useCalm();
  const { accent, accent2 } = plugin.colors;
  const instrument = plugin.type === 'instrument';
  const grande = hasImage(plugin.slug, 'ui-hero@3x.webp') ? 'ui-hero@3x.webp' : 'ui-hero.webp';
  const styles = plugin.slug === 'sing-it-back';
  // Gros plan sur le grand knob, à sa vraie place (table des knobs), sinon au centre bas.
  const [W, H] = imageSize(plugin.slug, 'ui-hero.webp');
  const spec = KNOBS[plugin.slug];
  const g = spec ? knobGeometry(spec, W) : null;
  const knobOrigine = g ? `${((g.cx / W) * 100).toFixed(1)}% ${((g.cy / H) * 100).toFixed(1)}%` : '50% 66%';
  const knobZoom = g ? Math.min(3.2, Math.max(1.9, 0.5 / ((2 * (g.ring + g.ringW)) / W))) : 1.9;

  const etapes: Etape[] = [
    {
      titre: dx.step1Title,
      texte: usage ?? fill(instrument ? dx.step1Instrument : dx.step1Effect, { name: plugin.name }),
      file: 'ui-hero.webp',
      zoom: 1.05,
      origine: '50% 0%',
    },
    {
      titre: instrument ? dx.step2Instrument : dx.step2Effect,
      texte: features[0] ?? '',
      file: grande,
      zoom: knobZoom,
      origine: knobOrigine,
    },
  ];
  if (plugin.presets.length >= 2) {
    etapes.push({
      titre: styles ? dx.step3StylesTitle : dx.step3Title,
      texte: fill(dx.step3Body, { n: plugin.presets.length, a: plugin.presets[0], b: plugin.presets[1] }),
      file: grande,
      zoom: 2.1,
      origine: '50% 100%',
    });
  }

  return (
    <ol className={`grid gap-4 ${etapes.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
      {etapes.map((e, k) => (
        <motion.li
          key={e.titre}
          initial={calm ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, delay: calm ? 0 : k * 0.1, ease: [0.34, 1.3, 0.5, 1] }}
          className="group overflow-hidden rounded-[1.5rem] border border-cream/10 bg-cream/[0.04]"
        >
          <div className="relative aspect-[16/10] overflow-hidden bg-night-deep">
            <Image
              src={pluginImage(plugin.slug, e.file)}
              alt=""
              fill
              loading="lazy"
              sizes={e.zoom > 1.5 ? '(max-width: 768px) 180vw, 760px' : '(max-width: 768px) 92vw, 380px'}
              className="object-cover"
              style={{ objectPosition: e.origine, transform: `scale(${e.zoom})`, transformOrigin: e.origine }}
            />
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-1/3"
              style={{ background: 'linear-gradient(to top, rgba(22,9,18,0.85), transparent)' }}
            />
            <span
              className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full font-display text-sm font-bold text-night shadow-lg"
              style={{ background: `linear-gradient(135deg, ${accent}, ${accent2})` }}
            >
              {k + 1}
            </span>
          </div>
          <div className="p-5">
            <h3 className="font-display text-xl font-bold text-cream">{e.titre}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-cream/65">{e.texte}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
