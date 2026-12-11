/**
 * Les presets du plugin, en pastilles immobiles.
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
  return (
    <ul className="flex flex-wrap gap-2.5">
      {presets.map((p, k) => (
        <li
          key={p}
          className="flex items-center gap-2 rounded-full border border-cream/15 bg-cream/[0.05] px-4 py-2 text-sm font-medium text-cream/80"
        >
          <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: k % 2 ? accent2 : accent }} />
          {p}
        </li>
      ))}
    </ul>
  );
}
