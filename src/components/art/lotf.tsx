// Original illustrations for "Lord of the Flies", drawn as inline SVG so they
// work offline, stay crisp on the iPhone screen and cost nothing.
import type { ReactNode } from 'react'

/** The island: sea, beach, jungle, mountain with signal smoke. Animated. */
export function IslandScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fde68a" /><stop offset=".55" stopColor="#fdba74" /><stop offset="1" stopColor="#fb7185" /></linearGradient>
        <linearGradient id="sea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#22d3ee" /><stop offset="1" stopColor="#0e7490" /></linearGradient>
        <linearGradient id="mtn" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4d7c0f" /><stop offset="1" stopColor="#166534" /></linearGradient>
        <radialGradient id="sun"><stop offset="0" stopColor="#fff7ed" /><stop offset="1" stopColor="#fdba74" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="400" height="240" fill="url(#sky)" />
      <circle cx="300" cy="70" r="60" fill="url(#sun)" />
      <circle cx="300" cy="70" r="22" fill="#fff7ed" />
      {/* smoke from the signal fire */}
      <g fill="#f8fafc" opacity=".85">
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx={168} cy={92} r={8 + i * 3}>
            <animate attributeName="cy" values="92;20" dur="6s" begin={`${i * 1.5}s`} repeatCount="indefinite" />
            <animate attributeName="cx" values="168;150" dur="6s" begin={`${i * 1.5}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values=".9;0" dur="6s" begin={`${i * 1.5}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </g>
      <path d="M70 180 Q120 120 168 95 Q210 120 250 150 Q300 165 340 180 Z" fill="url(#mtn)" />
      <path d="M150 104 Q168 95 186 104 L180 112 Q168 106 156 112 Z" fill="#a16207" opacity=".5" />
      <path d="M163 98 q5 -9 5 -14 q4 6 3 14 Z" fill="#f97316"><animate attributeName="d" values="M163 98 q5 -9 5 -14 q4 6 3 14 Z;M163 98 q3 -11 6 -16 q3 8 2 16 Z;M163 98 q5 -9 5 -14 q4 6 3 14 Z" dur="1s" repeatCount="indefinite" /></path>
      {/* jungle */}
      <g fill="#15803d">
        {[90, 115, 220, 260, 290, 310].map((x, i) => <circle key={x} cx={x} cy={168 - (i % 2) * 6} r={16 + (i % 3) * 3} />)}
      </g>
      <path d="M40 190 Q200 160 370 190 L370 200 L40 200 Z" fill="#fde68a" />
      {/* palm */}
      <g transform="translate(330 186)">
        <path d="M0 0 Q-6 -30 4 -58" stroke="#92400e" strokeWidth="5" fill="none" />
        <g fill="#16a34a" transform="translate(4 -58)">
          <animateTransform attributeName="transform" type="rotate" values="-3 4 -58;4 4 -58;-3 4 -58" dur="4s" repeatCount="indefinite" additive="sum" />
          <path d="M0 0 Q20 -8 34 6 Q18 0 0 0" /><path d="M0 0 Q-20 -8 -34 6 Q-18 0 0 0" /><path d="M0 0 Q8 -22 26 -24 Q12 -12 0 0" /><path d="M0 0 Q-8 -22 -26 -24 Q-12 -12 0 0" />
        </g>
      </g>
      {/* conch on the sand */}
      <g transform="translate(110 186) scale(.35)"><Conch /></g>
      <rect y="196" width="400" height="44" fill="url(#sea)" />
      <g stroke="#cffafe" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".8">
        {[0, 1, 2].map((r) => (
          <path key={r} d={`M${-40 + r * 30} ${208 + r * 10} q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0`}>
            <animateTransform attributeName="transform" type="translate" values="0 0;40 0;0 0" dur={`${5 + r}s`} repeatCount="indefinite" />
          </path>
        ))}
      </g>
    </svg>
  )
}

function Conch() {
  return (
    <g>
      <path d="M10 40 Q0 10 30 4 Q60 0 70 20 Q78 38 60 48 Q40 58 10 40 Z" fill="#fecdd3" stroke="#be185d" strokeWidth="3" />
      <path d="M60 48 Q72 52 80 46 Q74 40 66 40" fill="#fda4af" stroke="#be185d" strokeWidth="3" />
      <path d="M30 12 Q48 12 52 26 Q54 38 40 40 Q28 40 28 30 Q28 22 38 22 Q44 24 42 30" fill="none" stroke="#be185d" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

// ---------- characters ----------

const SKIN = '#fcd9b6'
const Face = ({ children, bg, skin = SKIN }: { children?: ReactNode; bg: string; skin?: string }) => (
  <>
    <circle cx="50" cy="50" r="50" fill={bg} />
    <path d="M22 100 Q22 76 50 76 Q78 76 78 100 Z" fill="#fff" opacity=".9" />
    <ellipse cx="50" cy="50" rx="22" ry="25" fill={skin} />
    {children}
  </>
)
const Eyes = ({ y = 50, color = '#1e293b' }: { y?: number; color?: string }) => (
  <><circle cx="41" cy={y} r="2.6" fill={color} /><circle cx="59" cy={y} r="2.6" fill={color} /></>
)
const Smile = ({ y = 61, sad = false }: { y?: number; sad?: boolean }) => (
  <path d={sad ? `M43 ${y + 3} Q50 ${y - 2} 57 ${y + 3}` : `M43 ${y} Q50 ${y + 5} 57 ${y}`} stroke="#7c2d12" strokeWidth="2.2" fill="none" strokeLinecap="round" />
)

const AVATARS: Record<string, ReactNode> = {
  ralph: (
    <Face bg="#bfdbfe">
      <path d="M27 46 Q26 22 50 21 Q75 22 73 46 Q66 32 56 34 Q48 28 40 34 Q32 32 27 46 Z" fill="#facc15" />
      <Eyes /><Smile />
      <path d="M22 100 Q22 76 50 76 Q78 76 78 100 Z" fill="#60a5fa" />
    </Face>
  ),
  jack: (
    <Face bg="#fecaca">
      <path d="M27 46 Q26 24 50 23 Q74 24 73 46 Q70 36 50 35 Q30 36 27 46 Z" fill="#dc2626" />
      <path d="M28 30 Q50 10 72 30 L72 34 Q50 24 28 34 Z" fill="#111827" />
      <circle cx="50" cy="19" r="3" fill="#facc15" />
      <path d="M33 55 L44 52 M56 52 L67 55" stroke="#b91c1c" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M38 45 L45 47 M62 45 L55 47" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
      <Eyes y={50} /><path d="M43 62 L57 62" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M22 100 Q22 76 50 76 Q78 76 78 100 Z" fill="#111827" />
    </Face>
  ),
  piggy: (
    <Face bg="#fde68a">
      <ellipse cx="50" cy="52" rx="25" ry="26" fill={SKIN} />
      <path d="M30 40 Q34 28 50 27 Q66 28 70 40 Q60 34 50 35 Q40 34 30 40 Z" fill="#a16207" />
      <circle cx="40" cy="50" r="7.5" fill="#e0f2fe" stroke="#334155" strokeWidth="2.4" />
      <circle cx="60" cy="50" r="7.5" fill="#e0f2fe" stroke="#334155" strokeWidth="2.4" />
      <path d="M47.5 50 L52.5 50" stroke="#334155" strokeWidth="2.4" />
      <path d="M39 47 L44 53" stroke="#334155" strokeWidth="1.4" />
      <Eyes /><Smile y={64} />
      <path d="M22 100 Q22 76 50 76 Q78 76 78 100 Z" fill="#fbbf24" />
    </Face>
  ),
  simon: (
    <Face bg="#ddd6fe" skin="#f1c79e">
      <path d="M27 50 Q24 22 50 22 Q76 22 73 50 L70 40 Q50 30 30 40 Z" fill="#1f2937" />
      <path d="M41 50 q2 -2 4 0 M55 50 q2 -2 4 0" stroke="#1e293b" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <Smile />
      <g transform="translate(68 30)"><circle r="3" fill="#facc15" />{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 5} cy={Math.sin((a * Math.PI) / 180) * 5} r="3" fill="#f472b6" />)}</g>
      <path d="M22 100 Q22 76 50 76 Q78 76 78 100 Z" fill="#8b5cf6" />
    </Face>
  ),
  roger: (
    <Face bg="#cbd5e1" skin="#e8c39e">
      <path d="M27 44 Q28 22 50 22 Q72 22 73 44 Q60 30 50 32 Q40 30 27 44 Z" fill="#292524" />
      <path d="M36 44 L46 48 M64 44 L54 48" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
      <rect x="35" y="47" width="30" height="8" rx="4" fill="#475569" opacity=".35" />
      <Eyes y={51} color="#0f172a" />
      <path d="M43 63 Q50 60 58 62" stroke="#7c2d12" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M22 100 Q22 76 50 76 Q78 76 78 100 Z" fill="#334155" />
      <ellipse cx="80" cy="82" rx="9" ry="7" fill="#78716c" />
    </Face>
  ),
  twins: (
    <g>
      <circle cx="50" cy="50" r="50" fill="#bbf7d0" />
      {[34, 66].map((x) => (
        <g key={x}>
          <path d={`M${x - 16} 100 Q${x - 16} 80 ${x} 80 Q${x + 16} 80 ${x + 16} 100 Z`} fill="#22c55e" />
          <ellipse cx={x} cy="56" rx="14" ry="16" fill={SKIN} />
          <path d={`M${x - 14} 52 Q${x - 14} 36 ${x} 36 Q${x + 14} 36 ${x + 14} 52 Q${x} 42 ${x - 14} 52 Z`} fill="#a16207" />
          <circle cx={x - 5} cy="56" r="2" fill="#1e293b" /><circle cx={x + 5} cy="56" r="2" fill="#1e293b" />
          <path d={`M${x - 4} 63 Q${x} 66 ${x + 4} 63`} stroke="#7c2d12" strokeWidth="1.8" fill="none" />
        </g>
      ))}
    </g>
  ),
  littluns: (
    <g>
      <circle cx="50" cy="50" r="50" fill="#fbcfe8" />
      {[[28, 62], [50, 54], [72, 62]].map(([x, y]) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx="11" ry="12" fill={SKIN} />
          <path d={`M${x - 11} ${y - 2} Q${x} ${y - 18} ${x + 11} ${y - 2} Q${x} ${y - 8} ${x - 11} ${y - 2}`} fill={x === 50 ? '#a16207' : '#facc15'} />
          <circle cx={x - 4} cy={y} r="1.7" fill="#1e293b" /><circle cx={x + 4} cy={y} r="1.7" fill="#1e293b" />
          <circle cx={x} cy={y + 6} r="1.6" fill="#7c2d12" />
        </g>
      ))}
    </g>
  ),
  officer: (
    <Face bg="#e0e7ff">
      <path d="M26 34 Q50 14 74 34 L76 40 L24 40 Z" fill="#fff" stroke="#1e3a8a" strokeWidth="2" />
      <rect x="24" y="38" width="52" height="6" rx="2" fill="#1e3a8a" />
      <circle cx="50" cy="31" r="4" fill="#facc15" />
      <Eyes y={53} />
      <path d="M40 62 Q50 58 60 62" stroke="#78350f" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M22 100 Q22 76 50 76 Q78 76 78 100 Z" fill="#1e3a8a" />
      <circle cx="44" cy="88" r="2" fill="#facc15" /><circle cx="56" cy="88" r="2" fill="#facc15" />
    </Face>
  ),
}

export function Avatar({ id, size = 64, className = '' }: { id: string; size?: number; className?: string }) {
  const art = AVATARS[id]
  if (!art) return null
  return <svg viewBox="0 0 100 100" width={size} height={size} className={`shrink-0 rounded-full ${className}`} aria-hidden><clipPath id={`c-${id}`}><circle cx="50" cy="50" r="50" /></clipPath><g clipPath={`url(#c-${id})`}>{art}</g></svg>
}
export const hasAvatar = (id: string) => id in AVATARS

// ---------- symbols, motifs, places ----------

const SYMBOLS: Record<string, { bg: string; art: ReactNode }> = {
  conch: { bg: '#ffe4e6', art: <g transform="translate(12 22)"><Conch /></g> },
  glasses: { bg: '#e0f2fe', art: <g stroke="#334155" strokeWidth="4" fill="#bae6fd"><circle cx="32" cy="52" r="15" /><circle cx="68" cy="52" r="15" /><path d="M47 50 Q50 46 53 50" fill="none" /><path d="M17 48 L8 42 M83 48 L92 42" fill="none" /><path d="M26 44 L36 58" stroke="#fff" strokeWidth="3" /><path d="M64 40 l6 -10 l2 10 z" fill="#fde047" stroke="#f59e0b" strokeWidth="2" /></g> },
  fire: { bg: '#ffedd5', art: <g><path d="M50 16 Q70 40 66 60 Q64 82 50 84 Q34 82 32 62 Q30 46 42 36 Q42 48 50 50 Q46 34 50 16 Z" fill="#f97316"><animate attributeName="d" dur="1.2s" repeatCount="indefinite" values="M50 16 Q70 40 66 60 Q64 82 50 84 Q34 82 32 62 Q30 46 42 36 Q42 48 50 50 Q46 34 50 16 Z;M52 14 Q72 42 66 62 Q62 82 50 84 Q34 82 33 62 Q31 44 44 34 Q43 48 50 50 Q48 32 52 14 Z;M50 16 Q70 40 66 60 Q64 82 50 84 Q34 82 32 62 Q30 46 42 36 Q42 48 50 50 Q46 34 50 16 Z" /></path><path d="M50 48 Q60 60 58 70 Q56 80 50 80 Q42 80 42 70 Q42 60 50 48 Z" fill="#fde047" /><path d="M26 88 L74 80 M26 80 L74 88" stroke="#92400e" strokeWidth="6" strokeLinecap="round" /></g> },
  beast: { bg: '#1e293b', art: <g><path d="M14 84 Q20 30 50 26 Q80 30 86 84 Z" fill="#0f172a" /><path d="M30 34 L24 18 L38 30 M70 34 L76 18 L62 30" fill="#0f172a" /><ellipse cx="38" cy="54" rx="7" ry="5" fill="#facc15"><animate attributeName="ry" values="5;5;.5;5" keyTimes="0;.9;.95;1" dur="4s" repeatCount="indefinite" /></ellipse><ellipse cx="62" cy="54" rx="7" ry="5" fill="#facc15"><animate attributeName="ry" values="5;5;.5;5" keyTimes="0;.9;.95;1" dur="4s" repeatCount="indefinite" /></ellipse><circle cx="38" cy="54" r="2" fill="#0f172a" /><circle cx="62" cy="54" r="2" fill="#0f172a" /><text x="50" y="96" textAnchor="middle" fontSize="9" fill="#94a3b8">?</text></g> },
  pighead: { bg: '#fef3c7', art: <g><path d="M50 60 L50 96" stroke="#78350f" strokeWidth="5" /><ellipse cx="50" cy="46" rx="26" ry="22" fill="#f9a8d4" /><path d="M28 32 L22 18 L38 28 M72 32 L78 18 L62 28" fill="#f472b6" /><ellipse cx="50" cy="54" rx="11" ry="8" fill="#f472b6" /><circle cx="46" cy="54" r="2" fill="#831843" /><circle cx="54" cy="54" r="2" fill="#831843" /><path d="M36 40 l8 3 M64 40 l-8 3" stroke="#831843" strokeWidth="3" strokeLinecap="round" />{[[20, 20], [78, 26], [70, 74], [24, 70]].map(([x, y], i) => <g key={i} fill="#1f2937"><circle cx={x} cy={y} r="2.5"><animateMotion dur={`${2 + i * .4}s`} repeatCount="indefinite" path="M0 0 q6 -6 0 -10 q-6 4 0 10" /></circle></g>)}</g> },
  hunt: { bg: '#dcfce7', art: <g><path d="M18 82 L80 20" stroke="#92400e" strokeWidth="5" strokeLinecap="round" /><path d="M80 20 L66 24 L76 34 Z" fill="#64748b" /><path d="M20 70 Q28 64 34 70 M26 86 Q34 80 40 86" stroke="#16a34a" strokeWidth="3" fill="none" /></g> },
  mask: { bg: '#fee2e2', art: <g><path d="M20 32 Q50 18 80 32 Q82 62 50 84 Q18 62 20 32 Z" fill="#f8fafc" stroke="#0f172a" strokeWidth="3" /><path d="M24 40 Q36 34 46 42 L46 48 Q36 42 26 50 Z" fill="#dc2626" /><path d="M76 40 Q64 34 54 42 L54 48 Q64 42 74 50 Z" fill="#111827" /><ellipse cx="38" cy="46" rx="5" ry="3" fill="#0f172a" /><ellipse cx="62" cy="46" rx="5" ry="3" fill="#0f172a" /><path d="M40 66 L60 66" stroke="#0f172a" strokeWidth="3" /><path d="M30 58 L36 70 M70 58 L64 70" stroke="#dc2626" strokeWidth="3" /></g> },
  clothes: { bg: '#f1f5f9', art: <g><path d="M30 22 L42 18 Q50 26 58 18 L70 22 L84 38 L74 46 L70 40 L70 84 L58 80 L52 86 L44 78 L30 84 L30 40 L26 46 L16 38 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" /><path d="M44 78 L48 66 L52 74 M58 80 L62 70" stroke="#475569" strokeWidth="2" fill="none" /></g> },
  sight: { bg: '#e0e7ff', art: <g><path d="M10 50 Q50 14 90 50 Q50 86 10 50 Z" fill="#fff" stroke="#3730a3" strokeWidth="3" /><circle cx="50" cy="50" r="15" fill="#4f46e5" /><circle cx="50" cy="50" r="7" fill="#0f172a" /><circle cx="55" cy="45" r="3" fill="#fff" /></g> },
  'light-dark': { bg: '#0f172a', art: <g><path d="M0 0 H50 V100 H0 Z" fill="#fef3c7" /><circle cx="50" cy="50" r="22" fill="#facc15" /><path d="M50 28 A22 22 0 0 1 50 72 Z" fill="#1e293b" /><circle cx="58" cy="42" r="3" fill="#f8fafc" opacity=".5" /><circle cx="78" cy="24" r="1.6" fill="#f8fafc" /><circle cx="84" cy="70" r="1.2" fill="#f8fafc" /></g> },
  'nature-culture': { bg: '#ecfccb', art: <g><path d="M20 84 L20 52 L36 38 L52 52 L52 84 Z" fill="#fde68a" stroke="#92400e" strokeWidth="2.5" /><rect x="30" y="64" width="10" height="20" fill="#92400e" /><path d="M70 84 L70 60" stroke="#78350f" strokeWidth="4" /><circle cx="70" cy="46" r="18" fill="#16a34a" /><circle cx="60" cy="56" r="10" fill="#15803d" /></g> },
  'one-many': { bg: '#fae8ff', art: <g><circle cx="24" cy="40" r="8" fill="#a21caf" /><path d="M14 72 Q14 52 24 52 Q34 52 34 72 Z" fill="#a21caf" />{[56, 70, 84, 63, 77].map((x, i) => <g key={i} fill="#c026d3" opacity={i > 2 ? .6 : 1}><circle cx={x} cy={i > 2 ? 30 : 44} r="6" /><path d={`M${x - 7} ${i > 2 ? 52 : 70} Q${x - 7} ${i > 2 ? 38 : 54} ${x} ${i > 2 ? 38 : 54} Q${x + 7} ${i > 2 ? 38 : 54} ${x + 7} ${i > 2 ? 52 : 70} Z`} /></g>)}</g> },
  forest: { bg: '#dcfce7', art: <g>{[[26, 18], [50, 28], [74, 14]].map(([x, s]) => <g key={x}><path d={`M${x} 86 L${x} 62`} stroke="#78350f" strokeWidth="4" /><path d={`M${x} ${s} L${x - 18} 66 L${x + 18} 66 Z`} fill="#15803d" /></g>)}<circle cx="44" cy="76" r="2" fill="#facc15" /><circle cx="50" cy="76" r="2" fill="#facc15" /></g> },
  beach: { bg: '#cffafe', art: <g><circle cx="72" cy="28" r="12" fill="#fde047" /><path d="M0 62 Q25 54 50 62 T100 62 V100 H0 Z" fill="#06b6d4" /><path d="M0 76 Q30 66 60 76 T100 74 V100 H0 Z" fill="#fde68a" /><g transform="translate(14 72) scale(.25)"><Conch /></g></g> },
  mountain: { bg: '#e0f2fe', art: <g><path d="M8 86 L40 30 L56 52 L68 40 L94 86 Z" fill="#65a30d" /><path d="M40 30 L33 44 L40 40 L46 44 Z" fill="#f8fafc" /><path d="M40 24 q4 -8 2 -14 q6 6 2 14 Z" fill="#f97316" /><circle cx="36" cy="12" r="5" fill="#e2e8f0" opacity=".8" /><circle cx="30" cy="5" r="4" fill="#e2e8f0" opacity=".6" /></g> },
  island: { bg: '#a5f3fc', art: <g><ellipse cx="50" cy="70" rx="38" ry="10" fill="#fde68a" /><path d="M24 68 Q40 40 56 46 Q68 50 78 68 Z" fill="#16a34a" /><path d="M66 66 Q64 46 70 34" stroke="#92400e" strokeWidth="3" fill="none" /><path d="M70 34 q10 -4 16 4 M70 34 q-10 -4 -16 4 M70 34 q4 -10 12 -12" stroke="#15803d" strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M0 80 Q25 74 50 80 T100 80 V100 H0 Z" fill="#06b6d4" /></g> },
}

export function SymbolArt({ id, size = 72, className = '' }: { id: string; size?: number; className?: string }) {
  const s = SYMBOLS[id]
  if (!s) return null
  return <svg viewBox="0 0 100 100" width={size} height={size} className={`shrink-0 rounded-2xl ${className}`} aria-hidden><rect width="100" height="100" rx="18" fill={s.bg} />{s.art}</svg>
}
export const hasSymbolArt = (id: string) => id in SYMBOLS
