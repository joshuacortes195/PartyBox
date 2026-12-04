// the host's route for any game, makes a room, then the host sets up and plays from the same phone

import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { load, newRoomCode } from '../lib/storage'
import { useBundle } from './bundles'
import { hostKey, myPlayerId, useHostRoom } from './room'
import type { GameBundle } from './types'
import NameForm from './NameForm'
import { shielded } from './tapShield'

// a dark screen while a game's code loads
export const Loading = () => <div className="min-h-[100dvh] bg-night" />

export default function HostPage() {
  const { id } = useParams()
  const bundle = useBundle(id)
  if (bundle === 'missing') return <Navigate to="/" replace />
  if (!bundle) return <Loading />
  // keyed so switching games gets a fresh room
  return <HostRoom key={bundle.module.id} bundle={bundle} />
}

function HostRoom({ bundle }: { bundle: GameBundle }) {
  const { module: mod, Setup, Screen } = bundle
  // reuses the room code from the last game in this browser so a refresh keeps everyone connected
  const [code] = useState(() => load<{ code?: string } | null>(hostKey(mod), null)?.code ?? newRoomCode())
  const [me] = useState(myPlayerId)
  const room = useHostRoom(mod, code, me)
  const seated = room.lobby.some((p) => p.id === me)

  // the host picks a name and takes the first seat
  if (!seated && !room.game) return <NameForm code={code} onName={room.join} />
  if (!room.game) return <Setup code={code} me={me} lobby={room.lobby} kick={room.kick} onStart={room.start} />

  // the host sees the same screen as everyone, plus the host tools
  const host = { canUndo: room.canUndo, undo: room.undo, skip: room.skip, remove: room.remove, playAgain: room.playAgain, canPlayAgain: room.canPlayAgain, toSetup: room.toSetup }
  return <Screen me={me} code={code} snap={{ code, lobby: room.lobby, game: room.view }} act={shielded(mod.tapShield, room.act)} host={host} />
}
