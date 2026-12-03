// the host's route, makes a room, then the host sets up and plays from the same phone

import { useState } from 'react'
import { load, newRoomCode } from '../../../lib/storage'
import { myPlayerId, useHostRoom } from '../room'
import NameForm from './NameForm'
import Phone from './Phone'
import Setup from './Setup'

// reuses the room code from the last game in this browser so a refresh keeps everyone connected
function startingCode() {
  return load<{ code?: string } | null>('pb:mm:host', null)?.code ?? newRoomCode()
}

export default function HostPage() {
  const [code] = useState(startingCode)
  const [me] = useState(myPlayerId)
  const room = useHostRoom(code, me)
  const seated = room.lobby.some((p) => p.id === me)

  // the host picks a name and takes the first seat
  if (!seated && !room.game) return <NameForm code={code} onName={room.join} />
  if (!room.game) return <Setup code={code} me={me} lobby={room.lobby} kick={room.kick} onStart={room.start} />

  // the host sees the same screen as everyone, plus the host tools in the menu
  const snap = { gameId: 'master-master' as const, code, run: '', rev: 0, lobby: room.lobby, game: room.game }
  const host = { canUndo: room.canUndo, undo: room.undo, skip: room.skip, remove: room.remove, playAgain: room.playAgain, toSetup: room.toSetup }
  return <Phone me={me} code={code} snap={snap} act={room.act} host={host} />
}
