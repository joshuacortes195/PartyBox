// the deep space backdrop every count up screen sits on

import '../theme.css'

// the same 60 stars every time, from a fixed seed
const STARS = (() => {
  let s = 7
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  return Array.from({ length: 60 }, () => ({ x: r() * 390, y: r() * 844, r: 0.6 + r() * 1.4, o: 0.3 + r() * 0.6, d: r() * 4 }))
})()

// the star field, fixed behind everything
export const StarField = () => (
  <svg className="pointer-events-none fixed inset-0 h-full w-full" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {STARS.map((st, i) => (
      <circle key={i} className="cu-star" cx={st.x} cy={st.y} r={st.r} fill="#ffffff" opacity={st.o} style={{ '--o': st.o, animationDelay: `${st.d}s` } as React.CSSProperties} />
    ))}
  </svg>
)

// the phone sized column with the stars behind it
export const Space = ({ children, wide }: { children: React.ReactNode; wide?: boolean }) => (
  <div className="cu-root relative min-h-[100dvh] overflow-x-hidden">
    <StarField />
    <main className={`relative mx-auto flex min-h-[100dvh] w-full flex-col gap-3.5 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[18px] ${wide ? 'max-w-3xl' : 'max-w-md'}`}>{children}</main>
  </div>
)

// a dark navy panel
export const Panel = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-xl bg-[#0e1430] ${className}`}>{children}</div>
)
