// add, edit, turn on/off and delete your own master rules

import { useState } from 'react'
import { newId } from '../../../lib/storage'
import { useCustomRules } from '../settings'
import { HoldButton } from '../../../ui'

export default function CustomRules() {
  const [rules, setRules] = useCustomRules()
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<string | null>(null)

  // adds a new rule, or saves the one being edited
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim().slice(0, 40)
    const body = text.trim().slice(0, 120)
    if (!body) return
    if (editing) setRules((rs) => rs.map((r) => (r.id === editing ? { ...r, title: t || body.slice(0, 24), text: body } : r)))
    else setRules((rs) => [{ id: newId(), title: t || body.slice(0, 24), text: body, on: true }, ...rs])
    setTitle('')
    setText('')
    setEditing(null)
  }

  // loads a rule into the form for editing
  const edit = (id: string) => {
    const r = rules.find((x) => x.id === id)
    if (!r) return
    setTitle(r.title)
    setText(r.text)
    setEditing(id)
  }

  const onCount = rules.filter((r) => r.on).length

  return (
    <div className="flex flex-col gap-4 font-round text-ink">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 font-serif text-3xl font-extrabold">My custom rules</h2>
        <span className="font-extrabold text-ink-soft">{onCount} on · mixed into the rules deck</span>
      </div>

      {/* new rule form */}
      <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-tan bg-paper p-4">
        <span className="text-xs font-extrabold tracking-[0.14em] text-berry">{editing ? 'EDIT RULE' : 'NEW RULE'}</span>
        <label className="sr-only" htmlFor="cr-title">Short name</label>
        <input id="cr-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder="Short name, like Pirate talk" className="rounded-lg border-2 border-[#e4d3b2] bg-white p-3 font-bold text-ink" />
        <label className="sr-only" htmlFor="cr-text">The rule</label>
        <input id="cr-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="The rule, like You must end every sentence with arr." className="rounded-lg border-2 border-[#e4d3b2] bg-white p-3 font-semibold text-ink" />
        <div className="flex justify-end gap-2">
          {editing && <button type="button" onClick={() => { setEditing(null); setTitle(''); setText('') }} className="rounded-lg px-4 py-3 font-extrabold underline">Cancel</button>}
          <button type="submit" disabled={!text.trim()} className="rounded-[10px] bg-forest px-5 py-3 font-extrabold text-cream">{editing ? 'Save rule' : 'Add rule'}</button>
        </div>
      </form>

      {/* the saved rules */}
      {rules.length === 0 && <p className="m-0 font-semibold text-ink-soft">No custom rules yet. Anything you add here gets shuffled into the Master Rules deck when you host.</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rules.map((r) => (
          <li key={r.id} className={`flex flex-wrap items-center gap-3 rounded-xl bg-paper p-3.5 ${r.on ? '' : 'opacity-70'}`}>
            <div className="min-w-0 flex-1">
              <div className="font-serif text-lg font-extrabold">{r.title}</div>
              <div className="font-semibold text-ink-soft">{r.text} {r.fromGame && <span className="text-xs font-extrabold text-berry">Saved from a game</span>}</div>
            </div>
            {/* on/off switch */}
            <button type="button" role="switch" aria-checked={r.on} aria-label={`${r.title} ${r.on ? 'on' : 'off'}`} onClick={() => setRules((rs) => rs.map((x) => (x.id === r.id ? { ...x, on: !x.on } : x)))} className={`relative h-8 w-14 rounded-full transition-colors ${r.on ? 'bg-forest' : 'bg-tan'}`}>
              <span className={`absolute top-1 h-6 w-6 rounded-full bg-paper transition-all ${r.on ? 'right-1' : 'left-1'}`} />
            </button>
            <button type="button" onClick={() => edit(r.id)} className="min-h-11 rounded-lg px-3 font-extrabold underline">Edit</button>
            {/* deleting a rule needs a hold */}
            <HoldButton label={`Hold to delete ${r.title}`} onConfirm={() => setRules((rs) => rs.filter((x) => x.id !== r.id))} className="min-h-11 rounded-lg px-3 font-extrabold text-berry">Delete</HoldButton>
          </li>
        ))}
      </ul>
    </div>
  )
}
