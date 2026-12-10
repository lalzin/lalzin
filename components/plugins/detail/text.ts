/**
 * Textes propres à la page d'un plugin. Le reste vient de lib/i18n.ts
 * (ui.plugins) et de lib/plugins.json (nom, accroche, points forts, presets).
 */
type Cles =
  | 'signalIn'
  | 'signalMidi'
  | 'signalOut'
  | 'knobLabel'
  | 'knobHint'
  | 'centre'
  | 'interfaceAlt'
  | 'free'
  | 'trustOs'
  | 'trustFormats'
  | 'trustEmail'
  | 'madeFor'
  | 'madeForNote'
  | 'noAax'
  | 'firstMinute'
  | 'firstMinuteEyebrow'
  | 'step1Title'
  | 'step1Effect'
  | 'step1Instrument'
  | 'step2Effect'
  | 'step2Instrument'
  | 'step3Title'
  | 'step3StylesTitle'
  | 'step3Body'
  | 'chainEyebrow'
  | 'chainPause'
  | 'chainPlay'
  | 'presetsCount'
  | 'suiteEyebrow'
  | 'suiteRest'
  | 'prev'
  | 'next'
  | 'seePlugin'
  | 'about';

export type DetailText = Record<Cles, string>;

export const DETAIL_TEXT: Record<'fr' | 'en', DetailText> = {
  fr: {
    signalIn: 'Ton son',
    signalMidi: 'Tes notes MIDI',
    signalOut: 'Avec {name}',
    knobLabel: 'Knob principal de {name}',
    knobHint: 'Tourne le knob',
    centre: 'Centre',
    interfaceAlt: 'interface du plugin',
    free: 'Gratuit',
    trustOs: '{os}',
    trustFormats: '{formats}',
    trustEmail: 'Lien de téléchargement reçu par e-mail, tout de suite',
    madeFor: 'Fait pour ton DAW',
    madeForNote: 'Tout DAW qui charge du VST3 ou de l’AU.',
    noAax: 'Pas de version Pro Tools (AAX).',
    firstMinute: 'Ta première minute',
    firstMinuteEyebrow: 'Prise en main',
    step1Title: 'Charge-le',
    step1Effect: 'Ouvre {name} en insert sur une piste ou un bus de ton DAW.',
    step1Instrument: 'Ouvre {name} sur une piste MIDI de ton DAW.',
    step2Effect: 'Tourne le knob',
    step2Instrument: 'Joue',
    step3Title: 'Choisis un preset',
    step3StylesTitle: 'Choisis un style',
    step3Body: '{n} au choix, dont « {a} » et « {b} ».',
    chainEyebrow: 'Ce qu’il fait',
    chainPause: 'Mettre le défilement en pause',
    chainPlay: 'Reprendre le défilement',
    presetsCount: '{n} au choix',
    suiteEyebrow: 'Groove Knobs',
    suiteRest: 'Le reste de la suite',
    prev: 'Précédent',
    next: 'Suivant',
    seePlugin: 'Voir le plugin',
    about: 'Le plugin',
  },
  en: {
    signalIn: 'Your sound',
    signalMidi: 'Your MIDI notes',
    signalOut: 'With {name}',
    knobLabel: '{name} main knob',
    knobHint: 'Turn the knob',
    centre: 'Centre',
    interfaceAlt: 'plugin interface',
    free: 'Free',
    trustOs: '{os}',
    trustFormats: '{formats}',
    trustEmail: 'Download link emailed to you, instantly',
    madeFor: 'Made for your DAW',
    madeForNote: 'Any DAW that loads VST3 or AU.',
    noAax: 'No Pro Tools (AAX) version.',
    firstMinute: 'Your first minute',
    firstMinuteEyebrow: 'Getting started',
    step1Title: 'Load it',
    step1Effect: 'Open {name} as an insert on a track or bus in your DAW.',
    step1Instrument: 'Open {name} on a MIDI track in your DAW.',
    step2Effect: 'Turn the knob',
    step2Instrument: 'Play',
    step3Title: 'Pick a preset',
    step3StylesTitle: 'Pick a style',
    step3Body: '{n} to choose from, including “{a}” and “{b}”.',
    chainEyebrow: 'What it does',
    chainPause: 'Pause the slideshow',
    chainPlay: 'Resume the slideshow',
    presetsCount: '{n} to choose from',
    suiteEyebrow: 'Groove Knobs',
    suiteRest: 'The rest of the suite',
    prev: 'Previous',
    next: 'Next',
    seePlugin: 'View plugin',
    about: 'The plugin',
  },
};

/** Remplace {cle} par sa valeur. */
export const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
