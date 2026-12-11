/**
 * Accessoires dessinés de l'affiche, dans le style des interfaces Groove
 * Knobs : formes pleines, contour sombre épais, un reflet clair. Chaque
 * accessoire tient dans un carré de 100 x 100 et prend les couleurs du
 * plugin (a = accent, b = accent2).
 */

export type Kind =
  | 'note'
  | 'star'
  | 'sparkle'
  | 'vinyl'
  | 'cassette'
  | 'lightning'
  | 'wave'
  | 'drop'
  | 'padlock'
  | 'kick'
  | 'mic'
  | 'discoball'
  | 'orbit'
  | 'headphones'
  | 'spiral'
  | 'eiffel'
  | 'beret'
  | 'scissors'
  | 'pads'
  | 'laser'
  | 'ufo'
  | 'bass'
  | 'sun'
  | 'firework'
  | 'rocket';

const INK = '#17121a';
const CREME = '#F5E8CF';
const SW = 5;

type P = { a: string; b: string };

const trait = { stroke: INK, strokeWidth: SW, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Forme({ kind, a, b }: { kind: Kind } & P) {
  switch (kind) {
    case 'note':
      return (
        <g {...trait}>
          <path d="M40 72 V22 L78 14 V62" fill="none" strokeWidth="10" />
          <path d="M40 72 V22 L78 14 V62 M40 30 L78 22" fill="none" stroke={CREME} strokeWidth="4" />
          <ellipse cx="30" cy="74" rx="14" ry="10" fill={a} transform="rotate(-20 30 74)" />
          <ellipse cx="68" cy="64" rx="14" ry="10" fill={b} transform="rotate(-20 68 64)" />
        </g>
      );
    case 'star':
      return (
        <path
          {...trait}
          fill={b}
          d="M50 8 L61 36 L91 37 L67 56 L76 86 L50 69 L24 86 L33 56 L9 37 L39 36 Z"
        />
      );
    case 'sparkle':
      return <path {...trait} fill={CREME} d="M50 6 Q56 44 94 50 Q56 56 50 94 Q44 56 6 50 Q44 44 50 6 Z" />;
    case 'vinyl':
      return (
        <g {...trait}>
          <circle cx="50" cy="50" r="42" fill="#221c26" />
          <circle cx="50" cy="50" r="33" fill="none" stroke="#3a3140" strokeWidth="2" />
          <circle cx="50" cy="50" r="25" fill="none" stroke="#3a3140" strokeWidth="2" />
          <circle cx="50" cy="50" r="15" fill={a} />
          <circle cx="50" cy="50" r="3" fill={INK} />
          <path d="M22 30 Q30 20 42 16" stroke={CREME} strokeWidth="3" opacity="0.6" fill="none" />
        </g>
      );
    case 'cassette':
      return (
        <g {...trait}>
          <rect x="8" y="22" width="84" height="56" rx="8" fill={a} />
          <rect x="20" y="32" width="60" height="22" rx="5" fill={CREME} />
          <circle cx="35" cy="43" r="6" fill={INK} />
          <circle cx="65" cy="43" r="6" fill={INK} />
          <path d="M28 78 L34 64 H66 L72 78" fill={b} />
        </g>
      );
    case 'lightning':
      return <path {...trait} fill={b} d="M58 6 L22 54 H46 L38 94 L78 40 H54 Z" />;
    case 'wave':
      return (
        <path
          {...trait}
          fill={a}
          d="M6 84 Q10 40 44 26 Q74 16 88 38 Q70 30 58 42 Q74 44 76 60 Q60 52 50 62 Q60 76 94 84 Z"
        />
      );
    case 'drop':
      return (
        <g {...trait}>
          <path d="M50 8 Q78 48 78 64 A28 28 0 0 1 22 64 Q22 48 50 8 Z" fill={b} />
          <path d="M36 62 Q36 72 46 76" stroke={CREME} strokeWidth="4" fill="none" />
        </g>
      );
    case 'padlock':
      return (
        <g {...trait}>
          <path d="M30 46 V32 A20 20 0 0 1 70 32 V46" fill="none" strokeWidth="9" />
          <path d="M30 46 V32 A20 20 0 0 1 70 32 V46" fill="none" stroke="#8a8090" strokeWidth="3" />
          <rect x="18" y="44" width="64" height="48" rx="10" fill={a} />
          <circle cx="50" cy="63" r="7" fill={INK} />
          <path d="M50 66 V80" strokeWidth="6" />
        </g>
      );
    case 'kick':
      return (
        <g {...trait}>
          <circle cx="50" cy="50" r="42" fill={b} />
          <circle cx="50" cy="50" r="31" fill={CREME} />
          <circle cx="50" cy="50" r="12" fill={a} />
          {[0, 60, 120, 180, 240, 300].map((r) => (
            <circle key={r} cx={(50 + 37 * Math.cos((r * Math.PI) / 180)).toFixed(2)} cy={(50 + 37 * Math.sin((r * Math.PI) / 180)).toFixed(2)} r="3" fill={INK} strokeWidth="0" />
          ))}
        </g>
      );
    case 'mic':
      return (
        <g {...trait}>
          <rect x="42" y="50" width="16" height="44" rx="5" fill="#3a3140" />
          <circle cx="50" cy="32" r="24" fill="#c9c2cc" />
          <path d="M32 26 H68 M30 36 H70 M38 16 V48 M50 8 V56 M62 16 V48" stroke="#8a8090" strokeWidth="2.5" />
          <rect x="36" y="52" width="28" height="8" rx="3" fill={a} />
        </g>
      );
    case 'discoball':
      return (
        <g {...trait}>
          <path d="M50 2 V12" />
          <circle cx="50" cy="54" r="40" fill="#bcb4c2" />
          <path
            d="M14 40 H86 M10 54 H90 M14 68 H86 M50 14 V94 M30 20 Q22 54 30 88 M70 20 Q78 54 70 88"
            stroke="#7c7384"
            strokeWidth="2.5"
            fill="none"
          />
          <path d="M26 30 L38 30 L38 40 L26 40 Z" fill={CREME} strokeWidth="0" />
          <path d="M58 58 L70 58 L70 68 L58 68 Z" fill={a} strokeWidth="0" opacity="0.8" />
          <path d="M40 72 L50 72 L50 82 L40 82 Z" fill={b} strokeWidth="0" opacity="0.8" />
          <circle cx="50" cy="54" r="40" fill="none" />
        </g>
      );
    case 'orbit':
      return (
        <g {...trait}>
          <ellipse cx="50" cy="50" rx="44" ry="16" fill="none" transform="rotate(-20 50 50)" />
          <circle cx="50" cy="50" r="22" fill={a} />
          <path d="M38 42 Q44 34 54 34" stroke={CREME} strokeWidth="4" fill="none" />
          <circle cx="88" cy="36" r="7" fill={b} />
        </g>
      );
    case 'headphones':
      return (
        <g {...trait}>
          <path d="M18 62 V48 A32 32 0 0 1 82 48 V62" fill="none" strokeWidth="9" />
          <path d="M18 62 V48 A32 32 0 0 1 82 48 V62" fill="none" stroke={b} strokeWidth="3" />
          <rect x="8" y="54" width="22" height="34" rx="8" fill={a} />
          <rect x="70" y="54" width="22" height="34" rx="8" fill={a} />
        </g>
      );
    case 'spiral':
      return (
        <path
          {...trait}
          fill="none"
          stroke={b}
          strokeWidth="8"
          d="M50 50 m0 -6 a6 6 0 1 1 -6 6 a12 12 0 1 1 12 12 a20 20 0 1 1 -20 -20 a28 28 0 1 1 28 28 a36 36 0 0 1 -36 -36"
        />
      );
    case 'eiffel':
      return (
        <g {...trait}>
          <path d="M50 4 L56 30 L62 54 L80 94 H62 Q50 74 38 94 H20 L38 54 L44 30 Z" fill="#b9aebf" />
          <path d="M40 54 H60 M45 30 H55" />
          <path d="M50 4 V0" />
        </g>
      );
    case 'beret':
      return (
        <g {...trait}>
          <path d="M8 64 Q10 24 54 22 Q94 24 92 58 Q80 72 50 72 Q20 72 8 64 Z" fill={a} />
          <path d="M52 22 Q52 12 58 8" fill="none" />
          <path d="M22 44 Q36 32 56 32" stroke={CREME} strokeWidth="4" fill="none" opacity="0.7" />
        </g>
      );
    case 'scissors':
      return (
        <g {...trait}>
          <path d="M44 52 L92 12 M44 46 L92 86" strokeWidth="9" />
          <path d="M44 52 L92 12 M44 46 L92 86" stroke="#c9c2cc" strokeWidth="3" />
          <circle cx="26" cy="30" r="15" fill={a} />
          <circle cx="26" cy="70" r="15" fill={a} />
          <circle cx="26" cy="30" r="6" fill={INK} />
          <circle cx="26" cy="70" r="6" fill={INK} />
        </g>
      );
    case 'pads':
      return (
        <g {...trait}>
          <rect x="6" y="6" width="88" height="88" rx="12" fill="#2a2330" />
          <rect x="16" y="16" width="30" height="30" rx="6" fill={a} />
          <rect x="54" y="16" width="30" height="30" rx="6" fill={CREME} />
          <rect x="16" y="54" width="30" height="30" rx="6" fill={CREME} />
          <rect x="54" y="54" width="30" height="30" rx="6" fill={b} />
        </g>
      );
    case 'laser':
      return (
        <g {...trait}>
          <path d="M6 70 L76 22 L94 30 L24 78 Z" fill={a} />
          <path d="M20 66 L74 30" stroke={CREME} strokeWidth="4" />
          <circle cx="86" cy="24" r="8" fill={CREME} />
        </g>
      );
    case 'ufo':
      return (
        <g {...trait}>
          <path d="M30 46 A20 20 0 0 1 70 46 Z" fill="#9fe6ff" />
          <ellipse cx="50" cy="56" rx="44" ry="14" fill={a} />
          <circle cx="28" cy="57" r="4" fill={CREME} />
          <circle cx="50" cy="61" r="4" fill={CREME} />
          <circle cx="72" cy="57" r="4" fill={CREME} />
          <path d="M34 72 L24 92 M66 72 L76 92" stroke={b} strokeWidth="4" />
        </g>
      );
    case 'bass':
      return (
        <g {...trait} transform="rotate(-35 50 50)">
          <rect x="45" y="4" width="10" height="56" rx="3" fill="#7a5034" />
          <rect x="41" y="0" width="18" height="12" rx="3" fill="#3a3140" />
          <path d="M50 52 C26 50 22 70 30 80 C36 88 30 96 50 96 C70 96 64 88 70 80 C78 70 74 50 50 52 Z" fill={a} />
          <rect x="40" y="70" width="20" height="6" rx="2" fill={INK} />
          <path d="M47 14 V74 M53 14 V74" stroke={CREME} strokeWidth="1.5" />
        </g>
      );
    case 'sun':
      return (
        <g {...trait}>
          <path d="M6 70 A44 44 0 0 1 94 70 Z" fill={b} />
          <path d="M14 56 H86 M22 44 H78" stroke={a} strokeWidth="7" />
          <path d="M6 70 A44 44 0 0 1 94 70 Z" fill="none" />
        </g>
      );
    case 'firework':
      // un bouquet : huit rayons et leurs étincelles
      return (
        <g {...trait}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((r, i) => (
            <g key={r} transform={`rotate(${r} 50 50)`}>
              <path d="M50 38 L50 12" stroke={INK} strokeWidth="9" />
              <path d="M50 38 L50 12" stroke={i % 2 ? a : b} strokeWidth="4" />
              <circle cx="50" cy="8" r="5" fill={i % 2 ? b : CREME} strokeWidth="3" />
            </g>
          ))}
          <circle cx="50" cy="50" r="10" fill={a} />
        </g>
      );
    case 'rocket':
      // une petite fusée rayée, comme Hype
      return (
        <g {...trait} transform="rotate(-20 50 50)">
          <path d="M34 34 L50 8 L66 34 Z" fill={b} />
          <rect x="34" y="34" width="32" height="46" fill={a} />
          <path d="M34 48 L66 38 M34 62 L66 52 M34 76 L66 66" stroke={INK} strokeWidth="5" />
          <path d="M42 80 L50 96 L58 80" fill={CREME} />
        </g>
      );
  }
}

export function Prop({ kind, a, b, className, style }: { kind: Kind; className?: string; style?: React.CSSProperties } & P) {
  return (
    <svg viewBox="-4 -4 108 108" aria-hidden className={className} style={style}>
      <Forme kind={kind} a={a} b={b} />
    </svg>
  );
}
