// the link between the center screen and the phones in one room
// uses supabase realtime when keys are set, otherwise BroadcastChannel between tabs on one computer

import { supabase } from './supabase'

// every message that goes over the room
export type Msg =
  | { t: 'hello'; from: string; name: string }
  | { t: 'act'; from: string; action: unknown }
  | { t: 'state'; snapshot: unknown }
  | { t: 'ping' }

export interface Channel {
  send: (m: Msg) => void
  close: () => void
}

// which transport this build uses, VITE_ROOMS=local forces tabs even with keys set
export const transport: 'supabase' | 'local' = supabase && import.meta.env.VITE_ROOMS !== 'local' ? 'supabase' : 'local'

// opens a room by its code and calls onMsg for everything other screens send
export function openChannel(code: string, onMsg: (m: Msg) => void, onReady?: () => void): Channel {
  if (transport === 'supabase' && supabase) {
    const client = supabase
    // ponytail: public broadcast channel, anyone with the code can listen in. fine for a party game, use private channels + rls if that changes
    const ch = client.channel(`room:${code}`, { config: { broadcast: { self: false } } })
    // messages sent before the socket is joined wait here instead of falling back to slow http
    let ready = false
    let queue: Msg[] = []
    const post = (m: Msg) => void ch.send({ type: 'broadcast', event: 'msg', payload: m })
    ch.on('broadcast', { event: 'msg' }, ({ payload }) => onMsg(payload as Msg))
    ch.subscribe((status) => {
      ready = status === 'SUBSCRIBED'
      if (!ready) return
      // only the newest state matters, older queued states get dropped
      const lastState = queue.findLast((m) => m.t === 'state')
      queue.filter((m) => m.t !== 'state' || m === lastState).forEach(post)
      queue = []
      onReady?.()
    })
    return {
      send: (m) => (ready ? post(m) : void queue.push(m)),
      close: () => void client.removeChannel(ch),
    }
  }

  // tabs on the same computer
  const bc = new BroadcastChannel(`partybox-${code}`)
  bc.onmessage = (e) => onMsg(e.data as Msg)
  queueMicrotask(() => onReady?.())
  return { send: (m) => bc.postMessage(m), close: () => bc.close() }
}
