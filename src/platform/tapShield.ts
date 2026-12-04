// stops a fast double tap from landing on the next screen's button
// after a move, taps are ignored for a moment, since a new button often shows up right under the finger

let until = 0

// swallows every click while the shield is up
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    if (Date.now() < until) {
      e.stopPropagation()
      e.preventDefault()
    }
  }, true)
}

// raises the shield for a short moment
export function shieldTaps(ms = 400) {
  until = Date.now() + ms
}

// wraps a game's act so every move raises the shield, only for games that ask for it
export function shielded<A>(on: boolean | undefined, act: (a: A) => void): (a: A) => void {
  return on ? (a) => { shieldTaps(); act(a) } : act
}
