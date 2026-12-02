// little sound effects made on the fly with web audio, no files to download

import { useEffect, useRef } from 'react'
import { load, useStored } from './storage'

export type Sound = 'draw' | 'flip' | 'turn' | 'bummer' | 'bonus' | 'lucky' | 'out' | 'win'

const KEY = 'pb:sound'
let ctx: AudioContext | null = null

// one tone with a quick fade in and out
function tone(at: number, freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, slideTo?: number) {
  const c = ctx!
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(gain).connect(c.destination)
  osc.start(at)
  osc.stop(at + dur + 0.05)
}

// a short burst of noise, sounds like a card sliding
function swish(at: number, dur = 0.18, vol = 0.12) {
  const c = ctx!
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
  const src = c.createBufferSource()
  const filter = c.createBiquadFilter()
  const gain = c.createGain()
  src.buffer = buf
  filter.type = 'bandpass'
  filter.frequency.value = 2200
  gain.gain.value = vol
  src.connect(filter).connect(gain).connect(c.destination)
  src.start(at)
}

// plays one effect, quietly does nothing if sound is off or the browser blocks audio
export function play(name: Sound) {
  if (!load(KEY, true)) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const t = ctx.currentTime + 0.01
    switch (name) {
      case 'draw': swish(t); break
      case 'flip': swish(t, 0.08, 0.1); tone(t + 0.05, 660, 0.12, 'triangle', 0.1); break
      case 'turn': tone(t, 880, 0.25, 'sine', 0.14); tone(t + 0.12, 1320, 0.3, 'sine', 0.1); break
      case 'bummer': tone(t, 220, 0.35, 'triangle', 0.2, 140); break
      case 'bonus': tone(t, 220, 0.2, 'triangle', 0.18, 160); tone(t + 0.18, 523, 0.15, 'square', 0.06); tone(t + 0.3, 784, 0.2, 'square', 0.06); break
      case 'lucky': [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.08, f, 0.25, 'triangle', 0.12)); break
      case 'out': [392, 330, 262, 196].forEach((f, i) => tone(t + i * 0.14, f, 0.3, 'sawtooth', 0.07)); break
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(t + i * 0.12, f, 0.35, 'triangle', 0.14)); break
    }
  } catch {
    // no audio on this device, the game works the same without it
  }
}

// the on/off switch, saved on this device
export const useSoundOn = () => useStored<boolean>(KEY, true)

// plays a sound whenever a value changes, but not for whatever was there when the screen loaded
export function useSoundOnChange(value: unknown, sound: Sound | null) {
  const prev = useRef(value)
  useEffect(() => {
    if (value === prev.current) return
    prev.current = value
    if (value == null || !sound) return
    play(sound)
  }, [value, sound])
}
