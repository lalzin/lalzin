/**
 * Textes propres à la page d'un plugin (visite de l'interface, mascotte).
 * Le reste vient de lib/i18n.ts (ui.plugins) et de lib/plugins.json.
 */
export type DetailText = Record<
  | 'tourEyebrow'
  | 'tourTitle'
  | 'tourIntro'
  | 'screen'
  | 'prev'
  | 'next'
  | 'autoplayOn'
  | 'autoplayOff'
  | 'mascotEyebrow'
  | 'posesCount'
  | 'showAll'
  | 'showLess'
  | 'nextPose'
  | 'interfaceAlt'
  | 'pose',
  string
>;

export const DETAIL_TEXT: Record<'fr' | 'en', DetailText> = {
  fr: {
    tourEyebrow: 'Dans ton DAW',
    tourTitle: 'Visite de l’interface',
    tourIntro: 'Chaque écran du plugin, tel qu’il s’affiche dans ton DAW.',
    screen: 'Écran',
    prev: 'Écran précédent',
    next: 'Écran suivant',
    autoplayOn: 'Mettre la visite en pause',
    autoplayOff: 'Reprendre la visite',
    mascotEyebrow: 'La mascotte',
    posesCount: '{n} poses',
    showAll: 'Voir les {n} poses',
    showLess: 'Moins de poses',
    nextPose: 'Changer la pose de la mascotte',
    interfaceAlt: 'interface du plugin',
    pose: 'pose',
  },
  en: {
    tourEyebrow: 'Inside your DAW',
    tourTitle: 'Interface tour',
    tourIntro: 'Every screen of the plugin, exactly as it shows up in your DAW.',
    screen: 'Screen',
    prev: 'Previous screen',
    next: 'Next screen',
    autoplayOn: 'Pause the tour',
    autoplayOff: 'Resume the tour',
    mascotEyebrow: 'The mascot',
    posesCount: '{n} poses',
    showAll: 'See all {n} poses',
    showLess: 'Fewer poses',
    nextPose: 'Change the mascot’s pose',
    interfaceAlt: 'plugin interface',
    pose: 'pose',
  },
};
