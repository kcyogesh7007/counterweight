// sound.ts — the game's little sound effects.
//
// No sound files: every sound is made on the spot by the browser's Web Audio
// "synthesizer". The notes are soft and bell-like (like a kalimba), and they
// all go through a gentle room echo so they sound warm rather than beepy.
//
//   pick    a soft wooden tick when you pick up a weight
//   hang    a kalimba note. Each weight you hang plays the NEXT note of a
//           calm 5-note scale, so filling a puzzle plays a little rising tune.
//   remove  steps the tune back down one note
//   hint    a quick sparkle
//   reset   a soft whoosh (and the tune starts again from the bottom)
//   win     the tune's ending: a rising arpeggio and a ringing chord
//
// Sound is ON unless the player switched it off (remembered in this browser).
// Browsers only allow sound after the player has tapped something; every
// sound here comes from a tap, so that's fine.

export type SoundName = 'pick' | 'hang' | 'remove' | 'hint' | 'reset' | 'win'

const STORAGE_KEY = 'counterweight:sound'
const VOLUME = 0.25

// ---------- On / off ----------

export function isSoundOn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setSoundOn(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // Storage blocked (e.g. private mode): the choice lasts until the page closes.
  }
  soundOnNow = on
}

let soundOnNow = isSoundOn()

// ---------- Playing ----------

let context: AudioContext | null = null
/** Where every sound goes: a little echo, then the speakers. */
let output: AudioNode | null = null

/** The browser's audio engine, made the first time a sound plays. */
function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  if (!context) {
    context = new AudioContext()
    output = makeOutput(context)
  }
  if (context.state === 'suspended') void context.resume()
  return context
}

/**
 * The sound "room": the dry sound plus a soft echo (reverb), through a gentle
 * limiter so several notes at once never get harsh or too loud.
 */
function makeOutput(ctx: AudioContext): AudioNode {
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.ratio.value = 4
  limiter.connect(ctx.destination)

  const input = ctx.createGain()
  input.gain.value = 0.6 // about as loud as the old, plainer sounds
  input.connect(limiter) // dry

  // The echo: 1.4 s of fading noise, used as the "shape" of a small room.
  const reverb = ctx.createConvolver()
  const length = Math.floor(ctx.sampleRate * 1.4)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3)
  }
  reverb.buffer = impulse
  const wet = ctx.createGain()
  wet.gain.value = 0.22
  input.connect(reverb).connect(wet).connect(limiter)
  return input
}

// The tune: a calm C-major pentatonic scale (no notes clash, whatever order).
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0]
/** How far up the tune we are (one step per weight hung). */
let step = 0

/** `hung`: for hang/remove, how many weights are hung NOW (keeps the tune in step with the puzzle). */
export function playSound(name: SoundName, hung?: number): void {
  // Tests listen for this to check the right sound happens at the right time.
  window.dispatchEvent(new CustomEvent('cw-sound', { detail: { name, on: soundOnNow } }))
  if (!soundOnNow) return
  const ctx = audio()
  if (!ctx || !output) return
  const t = ctx.currentTime + 0.01

  switch (name) {
    case 'pick':
      tick(ctx, t)
      break
    case 'hang':
      if (hung !== undefined) step = Math.max(0, hung - 1)
      kalimba(ctx, t, SCALE[step % SCALE.length], 0.9)
      step++
      break
    case 'remove':
      step = hung !== undefined ? hung : Math.max(0, step - 1)
      kalimba(ctx, t, SCALE[step % SCALE.length] / 2, 0.55) // the same note, an octave lower and softer
      break
    case 'hint':
      ;[1567.98, 2093.0, 2637.02].forEach((f, i) => kalimba(ctx, t + i * 0.06, f, 0.3))
      break
    case 'reset':
      step = 0
      whoosh(ctx, t)
      break
    case 'win':
      step = 0
      // Up the scale, then a soft chord that rings on
      ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => kalimba(ctx, t + 0.1 + i * 0.09, f, 0.8))
      ;[523.25, 783.99, 1318.51].forEach((f) => kalimba(ctx, t + 0.5, f, 0.55, 1.8))
      break
  }
}

/**
 * One kalimba-like note: a pure tone that rings and fades, plus a quick bright
 * "pluck" an octave and a bit higher that dies away almost at once.
 */
function kalimba(ctx: AudioContext, at: number, frequency: number, volume: number, ring = 0.9) {
  partial(ctx, at, frequency, volume, ring, 'sine')
  partial(ctx, at, frequency * 2.01, volume * 0.25, ring * 0.35, 'sine')
  partial(ctx, at, frequency * 4.2, volume * 0.12, 0.06, 'triangle') // the pluck
}

function partial(ctx: AudioContext, at: number, frequency: number, volume: number, length: number, shape: OscillatorType) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = shape
  osc.frequency.setValueAtTime(frequency, at)
  // A very quick fade in (no click), then a long, natural fade out
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume * VOLUME, at + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(output!)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

/** A soft wooden tick: a tiny tap of filtered noise with a low knock under it. */
function tick(ctx: AudioContext, at: number) {
  noiseBurst(ctx, at, { length: 0.04, filter: 'bandpass', from: 3200, to: 2200, volume: 0.35 })
  partial(ctx, at, 330, 0.35, 0.07, 'sine')
}

/** A soft "whoosh": a puff of noise swept from high to low. */
function whoosh(ctx: AudioContext, at: number) {
  noiseBurst(ctx, at, { length: 0.32, filter: 'bandpass', from: 2000, to: 300, volume: 0.4, attack: 0.07 })
}

type NoiseOptions = { length: number; filter: BiquadFilterType; from: number; to: number; volume: number; attack?: number }

function noiseBurst(ctx: AudioContext, at: number, { length, filter: type, from, to, volume, attack = 0.004 }: NoiseOptions) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.Q.value = 1.2
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + length)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume * VOLUME, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  noise.connect(filter).connect(gain).connect(output!)
  noise.start(at)
  noise.stop(at + length)
}
