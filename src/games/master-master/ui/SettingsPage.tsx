// master master settings page: custom rules and hosting defaults

import { Link } from 'react-router'
import { useHostDefaults } from '../settings'
import CustomRules from './CustomRules'

export default function SettingsPage() {
  const [defaults, setDefaults] = useHostDefaults()

  return (
    <div className="cabin-wood min-h-screen font-round text-[#f8ecd6]">
      <div className="cabin-plaid" />
      <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-6 pb-14 pt-7">
        <header className="flex flex-col gap-1.5">
          <Link to="/" className="inline-flex min-h-11 items-center font-extrabold text-straw no-underline">Back to PartyBox</Link>
          <h1 className="m-0 font-serif text-4xl font-extrabold text-gold sm:text-5xl">Your Master Master settings</h1>
          <p className="m-0 text-straw">Saved on this device.</p>
        </header>

        <div className="flex flex-wrap items-start gap-6">
          <section className="min-w-0 flex-[999_1_560px] rounded-[18px] border-8 border-paper bg-cream p-5">
            <CustomRules />
          </section>

          {/* defaults used when this device hosts */}
          <section className="flex flex-[1_1_320px] flex-col gap-4 rounded-2xl border-2 border-bark bg-[rgba(246,234,211,0.08)] p-5">
            <h2 className="m-0 font-serif text-2xl font-extrabold text-gold">When I host</h2>
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-2 font-extrabold">Default mode</legend>
              {(['elimination', 'fewest'] as const).map((m) => (
                <label key={m} className="flex items-center gap-3 font-bold">
                  <input type="radio" name="mode" checked={defaults.mode === m} onChange={() => setDefaults({ ...defaults, mode: m })} className="h-5 w-5 accent-amber" />
                  {m === 'elimination' ? 'Elimination' : 'Fewest penalties'}
                </label>
              ))}
            </fieldset>
            <label className="flex items-center justify-between gap-3 font-extrabold">
              Penalties to be out
              <input type="number" min={1} max={15} value={defaults.limit} onChange={(e) => setDefaults({ ...defaults, limit: Math.min(15, Math.max(1, Number(e.target.value) || 7)) })} className="w-20 rounded-lg bg-cream p-2 text-center font-serif text-2xl font-extrabold text-ink" />
            </label>
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-2 font-extrabold">Starting rules</legend>
              {(['random', 'pick'] as const).map((d) => (
                <label key={d} className="flex items-center gap-3 font-bold">
                  <input type="radio" name="deal" checked={defaults.deal === d} onChange={() => setDefaults({ ...defaults, deal: d })} className="h-5 w-5 accent-amber" />
                  {d === 'random' ? 'Deal 2 at random' : "I'll pick 2"}
                </label>
              ))}
            </fieldset>
          </section>
        </div>
      </div>
    </div>
  )
}
