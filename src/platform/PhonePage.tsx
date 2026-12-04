// the phone route for a room, asks for a name once, then shows whichever game the host is running

import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { prettyCode } from '../lib/storage'
import { useBundle } from './bundles'
import { usePhoneRoom } from './room'
import NameForm from './NameForm'
import { shielded } from './tapShield'

export default function PhonePage() {
  const { code = '' } = useParams()
  // name is remembered per tab so a refresh drops you straight back in
  const [name, setName] = useState<string | null>(() => sessionStorage.getItem('pb:name'))
  const { me, snap, act, lost } = usePhoneRoom(code, name)
  // the first snapshot says which game this room is playing
  const bundle = useBundle(snap?.gameId)

  // puts this phone's own secret back into the public copy
  const view = useMemo(() => {
    if (!snap || !bundle || bundle === 'missing') return null
    const mod = bundle.module
    const game = snap.game && snap.hasMine && mod.reveal ? mod.reveal(snap.game, snap.mine, me) : snap.game
    return { code: snap.code, lobby: snap.lobby, game }
  }, [snap, bundle, me])

  // name entry before joining
  if (!name) return <NameForm code={code} onName={(n) => { sessionStorage.setItem('pb:name', n); setName(n) }} />

  // waiting for the host to answer, or for the game's code to load
  if (!bundle || bundle === 'missing' || !view) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-night p-6 text-center text-chalk">
        <p className="m-0 font-display text-3xl font-extrabold">Connecting to room {prettyCode(code)}<span className="anim-dots">...</span></p>
        <p className="m-0 text-fog">{bundle === 'missing' ? 'This room is playing a game this version of PartyBox does not have. Try reloading.' : 'Make sure the host has PartyBox open.'}</p>
      </div>
    )
  }

  const { Screen } = bundle
  return (
    <>
      {/* shows when the host stops answering, it clears itself when they're back */}
      {lost && <div role="status" className="anim-rise fixed inset-x-0 top-0 z-50 bg-pink px-4 py-2.5 text-center font-bold text-night">Lost the host. Is their phone still on this game? Reconnecting<span className="anim-dots">...</span></div>}
      <Screen me={me} code={code} snap={view} act={shielded(bundle.module.tapShield, act)} />
    </>
  )
}
