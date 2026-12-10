import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { Plugin } from '@/lib/plugins';

/**
 * Vitrine propre à chaque plugin : une démonstration visuelle et jouable de
 * ce que fait CE plugin (spectre filtré, phase du kick, tête qui tourne…).
 * Chaque vitrine vit dans son propre fichier et n'est chargée que sur la
 * page de son plugin. Un plugin absent de la table retombe sur la session
 * de DAW générique (InSession).
 */
export type ShowcaseProps = { plugin: Plugin };

type L = { fr: string; en: string };
export type Showcase = { eyebrow: L; title: L; Comp: ComponentType<ShowcaseProps> };

const d = (load: () => Promise<{ default: ComponentType<ShowcaseProps> }>) =>
  dynamic(load, { loading: () => <div className="h-[26rem] rounded-[1.5rem] bg-cream/[0.03]" /> });

export const SHOWCASES: Record<string, Showcase> = {
  'french-filter': {
    eyebrow: { fr: 'Le filtre', en: 'The filter' },
    title: { fr: 'Balaye le spectre', en: 'Sweep the spectrum' },
    Comp: d(() => import('./FrenchFilterShowcase')),
  },
  'kick-lock': {
    eyebrow: { fr: 'La phase', en: 'Phase' },
    title: { fr: 'Kick et sub, enfin d’accord', en: 'Kick and sub, finally in tune' },
    Comp: d(() => import('./KickLockShowcase')),
  },
  ballroom: {
    eyebrow: { fr: 'La salle', en: 'The room' },
    title: { fr: 'Choisis ta salle', en: 'Pick your room' },
    Comp: d(() => import('./BallroomShowcase')),
  },
  backwash: {
    eyebrow: { fr: 'L’aspiration', en: 'The swell' },
    title: { fr: 'La réverbe arrive avant le son', en: 'The reverb comes before the sound' },
    Comp: d(() => import('./BackwashShowcase')),
  },
  crackle: {
    eyebrow: { fr: 'Le grain', en: 'The grain' },
    title: { fr: 'Pose le diamant', en: 'Drop the needle' },
    Comp: d(() => import('./CrackleShowcase')),
  },
  'sing-it-back': {
    eyebrow: { fr: 'La foule', en: 'The crowd' },
    title: { fr: 'Fais chanter la salle', en: 'Make the room sing' },
    Comp: d(() => import('./SingItBackShowcase')),
  },
  'head-spin': {
    eyebrow: { fr: 'Le mouvement', en: 'The motion' },
    title: { fr: 'Le son tourne autour de toi', en: 'The sound spins around you' },
    Comp: d(() => import('./HeadSpinShowcase')),
  },
  'boogie-trio': {
    eyebrow: { fr: 'Le chorus', en: 'The chorus' },
    title: { fr: 'Trois voix qui ondulent', en: 'Three voices, swaying' },
    Comp: d(() => import('./BoogieTrioShowcase')),
  },
  'daft-chunk': {
    eyebrow: { fr: 'Le découpage', en: 'The chop' },
    title: { fr: 'Découpe, réordonne, boucle', en: 'Chop, reorder, loop' },
    Comp: d(() => import('./DaftChunkShowcase')),
  },
  'pew-pew': {
    eyebrow: { fr: 'Le laser', en: 'The laser' },
    title: { fr: 'Tire des pew', en: 'Fire some pews' },
    Comp: d(() => import('./PewPewShowcase')),
  },
  slapper: {
    eyebrow: { fr: 'La corde', en: 'The string' },
    title: { fr: 'Slappe la corde', en: 'Slap the string' },
    Comp: d(() => import('./SlapperShowcase')),
  },
};
