// the little looping picture on each master rule card

import type { ArtKey } from '../cards'

interface Props { art: ArtKey; word?: string; className?: string }

// shared skin and line colors for the drawings
const skin = '#e9b48a'
const line = '#3a2618'

export default function RuleArt({ art, word, className = '' }: Props) {
  // background tint per kind of picture
  const bg = art === 'no-word' || art === 'no-name' ? '#dfe7d6' : art === 'no-face' || art === 'no-point' || art === 'no-arms' || art === 'no-teeth' ? '#f3d4c8' : art === 'custom' || art === 'blank' ? '#e7dcc6' : '#f3d9a4'
  return (
    <svg viewBox="0 0 96 80" className={`shrink-0 rounded-[10px] ${className}`} style={{ background: bg }} role="img" aria-label={label(art, word)}>
      {picture(art, word)}
    </svg>
  )
}

// words read out by screen readers for each picture
function label(art: ArtKey, word?: string) {
  switch (art) {
    case 'slap': return 'A hand slapping the table'
    case 'no-name': return 'A first name being crossed out'
    case 'no-word': return `The word ${word ?? ''} being crossed out`
    case 'stand': return 'A person standing up'
    case 'raise-hand': return 'A hand being raised'
    case 'no-face': return 'A hand reaching for a face, crossed out'
    case 'no-point': return 'A pointing finger, crossed out'
    case 'no-arms': return 'Crossed arms, crossed out'
    case 'no-teeth': return 'A grin showing teeth, crossed out'
    case 'clap': return 'Two hands clapping'
    case 'phone-tap': return 'A left hand tapping a phone'
    case 'one-hand': return 'One hand on the table'
    case 'blank': return 'A blank card with a pencil'
    default: return 'A custom rule'
  }
}

// a cartoon hand, used by a few pictures
const Hand = ({ x = 48, y = 52 }) => (
  <g>
    <ellipse cx={x} cy={y} rx="18" ry="9" fill={skin} stroke={line} strokeWidth="2.5" />
    {[-17, -8, 1, 10].map((dx, i) => (
      <rect key={i} x={x + dx} y={y - 18 + (i === 1 || i === 2 ? -4 : 0)} width="7" height={i === 1 || i === 2 ? 22 : 18} rx="3.5" fill={skin} stroke={line} strokeWidth="2.5" />
    ))}
  </g>
)

// a simple person, used by the standing picture
const Person = ({ color }: { color: string }) => (
  <g>
    <circle cx="48" cy="26" r="10" fill={color} />
    <rect x="37" y="38" width="22" height="26" rx="8" fill={color} />
  </g>
)

// the red no sign that shakes over things you can't do
const NoSign = () => (
  <g className="art-shake">
    <circle cx="48" cy="40" r="30" fill="none" stroke="#9c2f22" strokeWidth="5" />
    <path d="M27 19 L69 61" stroke="#9c2f22" strokeWidth="5" />
  </g>
)

function picture(art: ArtKey, word?: string) {
  switch (art) {
    // hand slapping the table with little impact lines
    case 'slap':
      return (
        <>
          <rect x="6" y="62" width="84" height="12" rx="3" fill="#8a5a32" />
          <g className="art-burst"><path d="M20 58 l-8 -6 M48 54 v-9 M76 58 l8 -6" stroke="#9c2f22" strokeWidth="4" strokeLinecap="round" /></g>
          <g className="art-slap"><Hand /></g>
        </>
      )

    // speech bubble with a name or word getting crossed out
    case 'no-name':
    case 'no-word': {
      const text = art === 'no-name' ? 'Sam' : word ?? '...'
      return (
        <>
          <circle cx="22" cy="58" r="11" fill="#2f4a33" />
          <rect x="11" y="68" width="22" height="12" rx="6" fill="#2f4a33" />
          <g className="art-bubble">
            <rect x="26" y="8" width="64" height="28" rx="10" fill="#fffaf0" stroke={line} strokeWidth="2.5" />
            <path d="M32 35 l-6 9 l12 -8" fill="#fffaf0" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
            <text x="58" y="27" textAnchor="middle" fontFamily="Nunito, sans-serif" fontWeight="800" fontSize={text.length > 5 ? 11 : 14} fill={line}>{text}</text>
            <path className="art-strike" d="M32 22 h52" stroke="#9c2f22" strokeWidth="4" strokeLinecap="round" />
          </g>
        </>
      )
    }

    // a person popping up out of their seat
    case 'stand':
      return (
        <>
          <rect x="22" y="58" width="52" height="8" rx="3" fill="#8a5a32" />
          <rect x="26" y="66" width="6" height="12" fill="#8a5a32" />
          <rect x="64" y="66" width="6" height="12" fill="#8a5a32" />
          <g className="art-stand"><Person color="#2f4a33" /></g>
        </>
      )

    // an arm going up
    case 'raise-hand':
      return (
        <>
          <Person color="#9c2f22" />
          <g className="art-raise"><rect x="56" y="14" width="8" height="30" rx="4" fill={skin} stroke={line} strokeWidth="2.5" /><circle cx="60" cy="12" r="6" fill={skin} stroke={line} strokeWidth="2.5" /></g>
        </>
      )

    // a hand creeping up to a face, with a no sign shaking over it
    case 'no-face':
      return (
        <>
          <circle cx="48" cy="38" r="22" fill={skin} stroke={line} strokeWidth="2.5" />
          <circle cx="40" cy="34" r="2.5" fill={line} /><circle cx="56" cy="34" r="2.5" fill={line} />
          <path d="M41 46 q7 5 14 0" fill="none" stroke={line} strokeWidth="2.5" strokeLinecap="round" />
          <g className="art-press"><rect x="64" y="40" width="20" height="12" rx="6" fill={skin} stroke={line} strokeWidth="2.5" /></g>
          <NoSign />
        </>
      )

    // a pointing finger, crossed out
    case 'no-point':
      return (
        <>
          <g className="art-press">
            <rect x="22" y="38" width="30" height="22" rx="8" fill={skin} stroke={line} strokeWidth="2.5" />
            <rect x="46" y="40" width="30" height="8" rx="4" fill={skin} stroke={line} strokeWidth="2.5" />
          </g>
          <NoSign />
        </>
      )

    // two arms folded over each other, crossed out
    case 'no-arms':
      return (
        <>
          <rect x="34" y="14" width="28" height="52" rx="10" fill="#2f4a33" />
          <rect x="20" y="36" width="56" height="10" rx="5" fill={skin} stroke={line} strokeWidth="2.5" transform="rotate(12 48 41)" />
          <rect x="20" y="36" width="56" height="10" rx="5" fill={skin} stroke={line} strokeWidth="2.5" transform="rotate(-12 48 41)" />
          <NoSign />
        </>
      )

    // a big grin showing teeth, crossed out
    case 'no-teeth':
      return (
        <>
          <circle cx="48" cy="40" r="24" fill={skin} stroke={line} strokeWidth="2.5" />
          <circle cx="39" cy="33" r="2.5" fill={line} /><circle cx="57" cy="33" r="2.5" fill={line} />
          <g className="art-press">
            <path d="M34 44 h28 q0 12 -14 12 q-14 0 -14 -12 z" fill="#fffaf0" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M41 44 v6 M48 44 v7 M55 44 v6" stroke={line} strokeWidth="1.8" />
          </g>
          <NoSign />
        </>
      )

    // a hand flat on the table, pressing down
    case 'one-hand':
      return (
        <>
          <rect x="6" y="62" width="84" height="12" rx="3" fill="#8a5a32" />
          <g className="art-press"><Hand x={48} y={54} /></g>
        </>
      )

    // two hands coming together with little clap lines
    case 'clap':
      return (
        <>
          <g className="art-burst"><path d="M48 14 v8 M30 20 l5 6 M66 20 l-5 6" stroke="#9c2f22" strokeWidth="4" strokeLinecap="round" /></g>
          <g className="art-shake"><rect x="28" y="30" width="16" height="36" rx="8" fill={skin} stroke={line} strokeWidth="2.5" transform="rotate(14 36 48)" /><rect x="52" y="30" width="16" height="36" rx="8" fill={skin} stroke={line} strokeWidth="2.5" transform="rotate(-14 60 48)" /></g>
        </>
      )

    // a phone with a hand tapping it, an L on the hand for left
    case 'phone-tap':
      return (
        <>
          <rect x="44" y="10" width="34" height="60" rx="6" fill={line} />
          <rect x="48" y="16" width="26" height="40" rx="3" fill="#e0a43a" />
          <g className="art-press">
            <rect x="14" y="42" width="34" height="14" rx="7" fill={skin} stroke={line} strokeWidth="2.5" />
            <text x="24" y="53" fontFamily="Nunito, sans-serif" fontWeight="800" fontSize="11" fill={line}>L</text>
          </g>
        </>
      )

    // a blank card with a pencil writing on it
    case 'blank':
      return (
        <>
          <rect x="22" y="12" width="44" height="58" rx="5" fill="#fffaf0" stroke={line} strokeWidth="2.5" />
          <path d="M30 30 h28 M30 40 h28 M30 50 h18" stroke="#d8c8a8" strokeWidth="3" strokeLinecap="round" />
          <g className="art-press"><path d="M62 58 l18 -24 l6 5 l-18 24 l-8 3 z" fill="#e0a43a" stroke={line} strokeWidth="2.5" strokeLinejoin="round" /></g>
        </>
      )

    // custom rules get a little house with a heart, they're house rules
    default:
      return (
        <>
          <path d="M24 40 L48 18 L72 40 V68 H24 Z" fill="#fffaf0" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
          <g className="art-press"><path d="M48 60 c-10 -7 -13 -12 -9 -16 c3 -3 7 -1 9 2 c2 -3 6 -5 9 -2 c4 4 1 9 -9 16 z" fill="#9c2f22" /></g>
        </>
      )
  }
}
