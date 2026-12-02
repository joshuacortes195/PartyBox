// the center screen route, makes a room and switches between setup and the table

import { useState } from 'react'
import { load, newRoomCode } from '../../../lib/storage'
import { useHostRoom } from '../room'
import Setup from './Setup'
import Table from './Table'

// reuses the room code from the last game in this browser so a refresh keeps everyone connected
function startingCode() {
  return load<{ code?: string } | null>('pb:mm:host', null)?.code ?? newRoomCode()
}

export default function HostPage() {
  const [code] = useState(startingCode)
  const room = useHostRoom(code)

  if (!room.game) return <Setup code={code} lobby={room.lobby} kick={room.kick} onStart={room.start} />
  return <Table game={room.game} code={code} canUndo={room.canUndo} onUndo={room.undo} onPlayAgain={room.playAgain} onSetup={room.toSetup} onSkip={room.skip} onRemove={room.remove} />
}
