// the link between the host phone and the other phones in one room
// uses supabase realtime when keys are set, otherwise BroadcastChannel between tabs on one computer

import { getSupabase, hasBackend } from './supabase'

// every message that goes over the room
export type Msg =
  | { t: 'hello'; from: string; name: string; key?: JsonWebKey }
  | { t: 'act'; from: string; action: unknown; aid?: string }
  | { t: 'state'; snapshot: unknown }
  | { t: 'ping' }

export interface Channel {
  send: (m: Msg) => void
  close: () => void
}

// which transport this build uses, VITE_ROOMS=local forces tabs even with keys set
export const transport: 'supabase' | 'local' = hasBackend && import.meta.env.VITE_ROOMS !== 'local' ? 'supabase' : 'local'

// opens a room by its code and calls onMsg for everything other screens send
export function openChannel(code: string, onMsg: (m: Msg) => void, onReady?: () => void): Channel {
  const pending = transport === 'supabase' ? getSupabase() : null
  if (pending) {
    // messages sent before the socket is joined wait here instead of falling back to slow http
    let ready = false
    let closed = false
    let queue: Msg[] = []
    let post: (m: Msg) => void = () => {}
    let close = () => {}

    pending.then((client) => {
      if (closed) return
      // ponytail: public broadcast channel, anyone with the code can listen in. drawn cards are encrypted per phone, the rest is table info anyway
      const ch = client.channel(`room:${code}`, { config: { broadcast: { self: false } } })
      post = (m) => void ch.send({ type: 'broadcast', event: 'msg', payload: m })
      close = () => void client.removeChannel(ch)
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
    })

    return {
      send: (m) => (ready ? post(m) : void queue.push(m)),
      close: () => {
        closed = true
        close()
      },
    }
  }

  // tabs on the same computer
  const bc = new BroadcastChannel(`partybox-${code}`)
  bc.onmessage = (e) => onMsg(e.data as Msg)
  queueMicrotask(() => onReady?.())
  return { send: (m) => bc.postMessage(m), close: () => bc.close() }
}
