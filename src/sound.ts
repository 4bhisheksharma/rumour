import { pluck, semitone, tick } from './kit/instruments.ts'
import { lerp } from './kit/maths.ts'
import { everyBeat, hiss, noiseBuffer, place, play, setUpSound, tone, whenSoundStarts, type Desk } from './kit/sound.ts'

setUpSound({ tail: 1.1, brightness: 0.5 })

/** How much of the group believes the rumour, from 0 to 1. The music gets busier with it. */
export const live = { share: 0 }

// Voices. A buzz or a breath through three moving filters is enough to sound like somebody talking nonsense.
const mouth = {
  a: [800, 1250, 2700],
  e: [480, 2000, 2700],
  i: [310, 2350, 3100],
  o: [470, 860, 2600],
  u: [340, 760, 2400],
} as const
type Vowel = keyof typeof mouth

interface Speech {
  pitch: number
  /** Each vowel with its pitch against the speaker's own. */
  words: Array<[Vowel, number]>
  beat?: number
  when?: number
  gain?: number
  pan?: number
  whisper?: boolean
}

function say(desk: Desk, { pitch, words, beat = 0.13, when = 0, gain = 0.2, pan = 0, whisper = false }: Speech) {
  const { ctx } = desk
  const at = Math.max(when, ctx.currentTime)
  const end = at + words.length * beat + 0.15
  let source: OscillatorNode | AudioBufferSourceNode
  if (whisper) {
    source = ctx.createBufferSource()
    source.buffer = noiseBuffer(ctx, 'white')
    source.loop = true
    source.start(at, Math.random() * 3)
  } else {
    source = ctx.createOscillator()
    source.type = 'sawtooth'
    source.frequency.setValueAtTime(pitch * words[0][1] * 0.94, at)
    words.forEach(([, height], i) => (source as OscillatorNode).frequency.setTargetAtTime(pitch * height, at + i * beat, 0.035))
    source.start(at)
  }
  source.stop(end)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, at)
  words.forEach((_, i) => {
    env.gain.setTargetAtTime(gain, at + i * beat, 0.014)
    env.gain.setTargetAtTime(i === words.length - 1 ? 0 : gain * 0.18, at + i * beat + beat * 0.62, 0.026)
  })
  for (const [i, level] of [1, 0.7, 0.32].entries()) {
    const shape = ctx.createBiquadFilter()
    shape.type = 'bandpass'
    shape.Q.value = whisper ? 5 : 8
    shape.frequency.setValueAtTime(mouth[words[0][0]][i], at)
    words.forEach(([vowel], step) => shape.frequency.setTargetAtTime(mouth[vowel][i], at + step * beat, 0.022))
    const part = ctx.createGain()
    part.gain.value = level
    source.connect(shape).connect(part).connect(env)
  }
  place(desk, env, { pan, room: 0.18 })
}

/** Everybody has a voice of their own. */
const pitchOf = (person: number) => [118, 205, 152, 236, 131, 188, 262, 170, 142, 220][person % 10]
const vowels: Vowel[] = ['a', 'e', 'i', 'o', 'u']

/** You explain, and they say something like "oh, I see". */
export function truth(person: number, pan: number) {
  play((desk) => {
    const now = desk.ctx.currentTime
    const pitch = pitchOf(person)
    say(desk, { pitch, words: [['o', 1.12], ['a', 1.26], ['i', 0.9]], beat: 0.14, gain: 0.5, pan, when: now + 0.04 })
    xylophone(desk, semitone(7), now, 0.13, pan)
    xylophone(desk, semitone(12), now + 0.09, 0.11, pan)
  })
}

/** Psst. */
export function whisper(pan: number, wait: number) {
  play((desk) => {
    const now = desk.ctx.currentTime + wait
    hiss(desk, { freq: 5200, q: 1.2, attack: 0.02, decay: 0.09, gain: 0.07, pan, when: now })
    const words = Array.from({ length: 3 }, (): [Vowel, number] => [vowels[Math.floor(Math.random() * 5)], 1])
    say(desk, { pitch: 1, words, beat: 0.095, whisper: true, gain: 0.75, pan, when: now + 0.07 })
  })
}

/** A sharp breath in, and "oh!" */
export function gasp(person: number, pan: number, wait: number) {
  play((desk) => {
    const now = desk.ctx.currentTime + wait
    hiss(desk, { freq: 900, to: 2600, q: 1.4, attack: 0.1, decay: 0.05, gain: 0.1, pan, when: now })
    say(desk, { pitch: pitchOf(person) * 1.1, words: [['o', 1], ['o', 1.5]], beat: 0.1, gain: 0.3, pan, when: now + 0.12 })
    pluck(desk, { freq: semitone(-21 + (person % 4)), gain: 0.2, pan, when: now + 0.12 }, 0.93, 0.6)
  })
}

export function won(voices: number) {
  play((desk) => {
    const now = desk.ctx.currentTime + 0.1
    for (const [i, note] of [0, 4, 7, 12, 16, 12, 16, 19].entries()) xylophone(desk, semitone(note), now + i * 0.095, 0.15, (i % 3) * 0.3 - 0.3)
    for (let i = 0; i < Math.min(6, voices); i++) say(desk, { pitch: pitchOf(i * 3 + 1) * 1.15, words: [['e', 1], ['i', 1.42], ['i', 1.3]], beat: 0.17, gain: 0.2, pan: (i % 5) * 0.3 - 0.6, when: now + 0.32 + i * 0.05 })
    for (const wait of [0.32, 0.48, 0.64, 0.72]) hiss(desk, { freq: 1500, q: 0.8, gain: 0.12, decay: 0.05, room: 0.3, when: now + wait })
  })
}

export function missed() {
  play((desk) => {
    const now = desk.ctx.currentTime + 0.15
    for (const [i, note] of [-6, -7, -8, -9].entries()) clarinet(desk, semitone(note), now + i * 0.24, i === 3 ? 0.75 : 0.22, 0.11)
  })
}

export const press = () => play((desk) => tick(desk))

// Music: somebody tiptoeing about with a secret.
function xylophone(desk: Desk, freq: number, when: number, gain: number, pan = 0, out?: AudioNode) {
  tone(desk, { freq, when, gain, attack: 0.001, decay: 0.24, pan, room: 0.2, out })
  tone(desk, { freq: freq * 3, when, gain: gain * 0.34, attack: 0.001, decay: 0.07, pan, out })
  hiss(desk, { freq: 2600, when, gain: gain * 0.25, decay: 0.012, pan, out })
}

function clarinet(desk: Desk, freq: number, when: number, length: number, gain: number, out?: AudioNode) {
  // A closed pipe: odd harmonics only.
  for (const [ratio, level] of [[1, 1], [3, 0.34], [5, 0.13], [7, 0.05]]) tone(desk, { freq: freq * ratio * 0.985, to: freq * ratio, when, gain: gain * level, attack: 0.035, decay: length * 1.5, room: 0.12, out })
}

/** Bass notes for each bar, as semitones from A4: the chord, then a step into the next one. */
const bars = [
  { bass: [-24, -21, -17, -18], chord: [-9, -5] },
  { bass: [-24, -21, -17, -20], chord: [-9, -5] },
  { bass: [-19, -16, -12, -13], chord: [-7, -4] },
  { bass: [-17, -13, -10, -25], chord: [-10, -5] },
  { bass: [-24, -21, -17, -18], chord: [-9, -5] },
  { bass: [-28, -24, -21, -18], chord: [-9, -4] },
  { bass: [-17, -13, -10, -13], chord: [-10, -5] },
  { bass: [-24, -17, -24, -29], chord: [-9, -5] },
]
const _ = null
/** Eight steps for each bar. */
const tune: Array<Array<number | null>> = [
  [7, _, 6, 7, _, 3, _, _],
  [0, _, 3, _, 7, _, _, _],
  [8, _, _, 7, 8, _, 5, _],
  [7, _, 5, _, 2, _, -1, _],
  [7, _, 6, 7, _, 10, _, _],
  [3, _, 8, _, 12, _, _, 11],
  [11, _, _, 8, _, 5, _, 2],
  [0, _, _, _, _, _, _, _],
]

export function startMusic() {
  return whenSoundStarts((desk) => {
    const { bed } = desk
    const level = desk.ctx.createGain()
    level.gain.value = 1.35
    level.connect(bed)
    let busy = 0
    let step = 0
    const beat = () => {
      busy = lerp(busy, live.share, 0.12)
      const eighth = 60 / (108 + busy * 26) / 2
      // Swung: the first of each pair is longer.
      return step % 2 ? eighth * 1.24 : eighth * 0.76
    }
    const end = everyBeat(desk, beat, (when, count) => {
      step = count + 1
      const at = count % 8
      const bar = Math.floor(count / 8)
      const { bass, chord } = bars[bar % 8]
      const round = Math.floor(bar / 8) % 4
      if (at % 2 === 0) pluck(desk, { freq: semitone(bass[at / 2]), when, gain: at === 6 ? 0.22 : 0.34, out: level }, 0.955, 0.42)
      if (at === 3 || at === 7) for (const note of chord) pluck(desk, { freq: semitone(note), when, gain: 0.09, pan: 0.25, out: level }, 0.94, 0.7)
      if (at === 2 || at === 6) {
        hiss(desk, { freq: 2300, q: 2.4, when, gain: 0.05 + busy * 0.05, decay: 0.035, pan: -0.25, room: 0.35, out: level })
        tone(desk, { freq: 1750, to: 1500, when, gain: 0.02, attack: 0.001, decay: 0.025, pan: -0.25, out: level })
      }
      // The more people know, the more whispering there is.
      if (at % 2 === 1 && Math.random() < busy * 1.3) hiss(desk, { freq: 5600, q: 1.6, when, gain: 0.035, attack: 0.012, decay: 0.05, pan: Math.random() * 1.4 - 0.7, out: level })
      const note = tune[bar % 8][at]
      if (note === null || round === 3) return
      if (round === 1) clarinet(desk, semitone(note - 12), when, 0.24, 0.075, level)
      else xylophone(desk, semitone(note), when, 0.07, 0.15, level)
      if (busy > 0.45 && round !== 1) clarinet(desk, semitone(note - 12), when, 0.2, 0.035, level)
    })
    return () => {
      end()
      level.disconnect()
    }
  })
}
