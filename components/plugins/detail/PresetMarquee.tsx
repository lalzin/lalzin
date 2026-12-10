'use client';

import { useCalm } from './hooks';

/**
 * Les presets en bandeau qui défile (pause au survol). Les lecteurs d'écran
 * lisent une liste unique, cachée à l'écran ; le bandeau est aria-hidden.
 * Version calme, ou moins de 8 presets : la liste en pastilles, immobile.
 */
export default function PresetMarquee({
  presets,
  accent,
  accent2,
}: {
  presets: string[];
  accent: string;
  accent2: string;
}) {
  const calm = useCalm();

  const pastille = (p: string, k: number) => (
    <li
      key={`${p}-${k}`}
      className="flex flex-none items-center gap-2 rounded-full border border-cream/15 bg-cream/[0.05] px-4 py-2 text-sm font-medium text-cream/80"
    >
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: k % 2 ? accent2 : accent }} />
      {p}
    </li>
  );

  if (calm || presets.length < 8) {
    return <ul className="flex flex-wrap gap-2.5">{presets.map(pastille)}</ul>;
  }

  // Deux rangées en sens inverse quand la liste est longue.
  const moitie = presets.length >= 10 ? Math.ceil(presets.length / 2) : presets.length;
  const rangees = moitie < presets.length ? [presets.slice(0, moitie), presets.slice(moitie)] : [presets];

  return (
    <div className="space-y-3">
      {/* Lecteurs d'écran : la liste une seule fois */}
      <ul className="sr-only">
        {presets.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {rangees.map((rangee, r) => {
        // Assez de pastilles pour couvrir la largeur, puis la copie qui boucle.
        const moitieBande = Array.from({ length: Math.ceil(10 / rangee.length) }, () => rangee).flat();
        return (
          <div key={r} aria-hidden className="gk-marquee overflow-hidden py-1">
            <div
              className="gk-marquee-track flex w-max"
              style={
                {
                  '--gk-speed': `${Math.max(28, moitieBande.length * 4)}s`,
                  animationDirection: r % 2 ? 'reverse' : 'normal',
                } as React.CSSProperties
              }
            >
              {[0, 1].map((copie) => (
                <ul key={copie} className="flex gap-2.5 pr-2.5">
                  {moitieBande.map((p, k) => pastille(p, k + r))}
                </ul>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
