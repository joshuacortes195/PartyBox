// the picture at the top of each game's card on the home page, drawn in that game's own look
// plain svg so the home page stays light and no game code loads until someone opens it

// a seeded scatter of stars for the space games
function stars(seed: number, n: number, w: number, h: number) {
  let s = seed
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  return Array.from({ length: n }, (_, i) => <circle key={i} cx={r() * w} cy={r() * h} r={0.5 + r() * 1.3} fill="#fff" opacity={0.3 + r() * 0.6} />)
}

// master master: cabin planks, a plaid stripe and three cream cards fanned out, a crown on the middle one
function MasterMaster() {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="320" height="180" fill="#5b3a26" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="0" y={14 + i * 34} width="320" height="2" fill="#3e2617" />)}
      <rect width="320" height="10" fill="#9c2f22" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={i * 44 + 30} width="6" height="10" fill="#2f4a33" />)}
      <g className="transition-transform duration-300 group-hover:-translate-x-2">
        <rect x="88" y="44" width="72" height="104" rx="9" fill="#f6ead3" stroke="#2b1d14" strokeWidth="3" transform="rotate(-14 124 96)" />
      </g>
      <g className="transition-transform duration-300 group-hover:translate-x-2">
        <rect x="160" y="44" width="72" height="104" rx="9" fill="#f6ead3" stroke="#2b1d14" strokeWidth="3" transform="rotate(14 196 96)" />
      </g>
      <g className="transition-transform duration-300 group-hover:-translate-y-2">
        <rect x="124" y="36" width="72" height="104" rx="9" fill="#fffaf0" stroke="#2b1d14" strokeWidth="3" />
        <path d="M136 98 L142 70 L153 86 L160 64 L167 86 L178 70 L184 98 Z" fill="#e0a43a" stroke="#2b1d14" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="136" y="100" width="48" height="8" rx="2" fill="#e0a43a" stroke="#2b1d14" strokeWidth="2.5" />
      </g>
    </svg>
  )
}

// bridge command: deep space, a starship and the two directive tracks
function BridgeCommand() {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="320" height="180" fill="#070b1f" />
      {stars(11, 40, 320, 180)}
      <g className="transition-transform duration-500 group-hover:translate-x-3">
        <path d="M70 70 L190 60 L230 74 L190 88 L70 80 Z" fill="#1d2650" stroke="#7fe3ff" strokeWidth="2" />
        <path d="M110 62 L140 40 L160 61 Z M110 86 L140 108 L160 87 Z" fill="#12406a" stroke="#7fe3ff" strokeWidth="2" />
        <circle cx="200" cy="74" r="4" fill="#7fe3ff" />
        <path d="M70 70 L52 75 L70 80 Z" fill="#ff8a5c" />
      </g>
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={40 + i * 50} y="124" width="42" height="14" rx="3" fill={i < 2 ? '#7fe3ff' : '#1d2650'} />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={40 + i * 41.6} y="148" width="35" height="14" rx="3" fill={i < 4 ? '#ff8a5c' : '#1d2650'} />)}
    </svg>
  )
}

// secret names: olive field radio with a 5 by 5 word grid, a few cards turned over and the trap
function SecretNames() {
  const key = 'o..n.t.o..a.t..o.n..t..o'
  const fill = (k: string) => ({ o: '#ff7a1a', t: '#2aa6a1', n: '#8a8466', a: '#111' })[k] ?? '#e9e4cc'
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="320" height="180" fill="#2f3524" />
      <g className="transition-transform duration-300 group-hover:scale-[1.03]" style={{ transformOrigin: '160px 90px' }}>
        {Array.from({ length: 25 }, (_, i) => {
          const k = key[i] ?? '.'
          return <rect key={i} x={52 + (i % 5) * 37} y={16 + Math.floor(i / 5) * 30} width="33" height="25" rx="3" fill={fill(k)} />
        })}
        {Array.from({ length: 25 }, (_, i) => (key[i] ?? '.') === '.' ? <rect key={i} x={58 + (i % 5) * 37} y={27 + Math.floor(i / 5) * 30} width="21" height="3" rx="1.5" fill="#b9b39c" /> : null)}
      </g>
      <path d="M266 92 v-26 M266 66 l16 -12" stroke="#ff7a1a" strokeWidth="3" strokeLinecap="round" />
      <rect x="248" y="92" width="38" height="32" rx="5" fill="none" stroke="#ff7a1a" strokeWidth="3" />
      <circle cx="258" cy="108" r="5" fill="#ff7a1a" />
    </svg>
  )
}

// frequency: dark wood, a glowing tuner dial and the red needle
function Frequency() {
  const pt = (deg: number, r: number) => [160 - r * Math.cos((deg * Math.PI) / 180), 160 - r * Math.sin((deg * Math.PI) / 180)]
  const wedge = (a1: number, a2: number) => {
    const [x1, y1] = pt(a1, 118)
    const [x2, y2] = pt(a2, 118)
    return `M160 160 L${x1} ${y1} A118 118 0 0 1 ${x2} ${y2} Z`
  }
  const fills = ['#7a4a1c', '#b8761f', '#ffb547', '#b8761f', '#7a4a1c']
  const [nx, ny] = pt(112, 108)
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="320" height="180" fill="#24160e" />
      <path d="M30 160 A130 130 0 0 1 290 160 Z" fill="#120b06" stroke="#6b4a2f" strokeWidth="5" />
      {fills.map((f, i) => <path key={i} d={wedge(104 + i * 7, 111 + i * 7)} fill={f} />)}
      {Array.from({ length: 19 }, (_, i) => {
        const [x1, y1] = pt(i * 10, 104)
        const [x2, y2] = pt(i * 10, i % 3 ? 112 : 120)
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ffb547" strokeWidth="2" opacity="0.8" />
      })}
      <g className="origin-[160px_160px] transition-transform duration-500 group-hover:-rotate-[18deg]">
        <line x1="160" y1="160" x2={nx} y2={ny} stroke="#ff3d2e" strokeWidth="5" strokeLinecap="round" />
      </g>
      <circle cx="160" cy="160" r="12" fill="#ff3d2e" />
    </svg>
  )
}

// camouflage: mint greenhouse, tilted sticker tiles with thick outlines and one leaf tile hiding among them
function Camouflage() {
  const tiles = [-4, 3, -2, 5, 2, -5, 4, -3]
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="320" height="180" fill="#e6f4e2" />
      {tiles.map((t, i) => {
        const x = 52 + (i % 4) * 58
        const y = 30 + Math.floor(i / 4) * 64
        const odd = i === 5
        return (
          <g key={i} transform={`rotate(${t} ${x + 24} ${y + 26})`} className={odd ? 'transition-transform duration-300 group-hover:-translate-y-1' : undefined}>
            <rect x={x + 5} y={y + 5} width="48" height="52" rx="10" fill="#12301f" />
            <rect x={x} y={y} width="48" height="52" rx="10" fill={odd ? '#0f5132' : '#ffffff'} stroke="#12301f" strokeWidth="3" />
            {odd
              ? <path d={`M${x + 24} ${y + 44} C${x + 10} ${y + 32} ${x + 12} ${y + 16} ${x + 24} ${y + 8} C${x + 36} ${y + 16} ${x + 38} ${y + 32} ${x + 24} ${y + 44} Z`} fill="#9fd39a" />
              : <rect x={x + 10} y={y + 22} width="28" height="6" rx="3" fill="#c3e2bd" />}
          </g>
        )
      })}
    </svg>
  )
}

// count up: deep space with number cards climbing in order
function CountUp() {
  const cards = [7, 23, 48, 71, 96]
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <rect width="320" height="180" fill="#050816" />
      {stars(7, 45, 320, 180)}
      <circle cx="160" cy="90" r="78" fill="#3d4fb8" opacity="0.18" />
      {cards.map((n, i) => (
        <g key={n} className="transition-transform duration-300 group-hover:-translate-y-2" style={{ transitionDelay: `${i * 40}ms` }}>
          <rect x={34 + i * 52} y={104 - i * 18} width="44" height="58" rx="8" fill={i === 4 ? '#9db8ff' : '#0e1430'} stroke="#9db8ff" strokeWidth="2" />
          <text x={56 + i * 52} y={140 - i * 18} textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="20" fill={i === 4 ? '#050816' : '#eef2ff'}>{n}</text>
        </g>
      ))}
    </svg>
  )
}

const THUMBS: Record<string, () => React.ReactElement> = {
  'master-master': MasterMaster,
  'bridge-command': BridgeCommand,
  'secret-names': SecretNames,
  frequency: Frequency,
  camouflage: Camouflage,
  'count-up': CountUp,
}

// the picture for one game, falls back to plain cards for a game without one yet
export default function GameThumb({ id }: { id: string }) {
  const Thumb = THUMBS[id]
  return (
    <div className="relative h-[180px] overflow-hidden bg-[#2a1f4a]" aria-hidden="true">
      {Thumb ? <Thumb /> : null}
    </div>
  )
}
