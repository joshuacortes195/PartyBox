// the phone route for a room, asks for a name once and then shows the controller

import { useState } from 'react'
import { useParams } from 'react-router'
import { usePhoneRoom } from '../room'
import NameForm from './NameForm'
import Phone from './Phone'

export default function PhonePage() {
  const { code = '' } = useParams()
  // name is remembered per tab so a refresh drops you straight back in
  const [name, setName] = useState<string | null>(() => sessionStorage.getItem('pb:name'))
  const { me, snap, act, lost } = usePhoneRoom(code, name)

  // name entry before joining
  if (!name) return <NameForm code={code} onName={(n) => { sessionStorage.setItem('pb:name', n); setName(n) }} />

  return (
    <>
      {/* shows when the host stops answering, it clears itself when they're back */}
      {lost && <div role="status" className="anim-rise fixed inset-x-0 top-0 z-50 bg-berry px-4 py-2.5 text-center font-round font-extrabold text-paper">Lost the host. Is their phone still on this game? Reconnecting<span className="anim-dots">...</span></div>}
      <Phone me={me} code={code} snap={snap} act={act} />
    </>
  )
}
