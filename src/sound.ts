import { degree, major5, mellow, semitone, tick } from './kit/instruments.ts'
import { between, clamp, lerp } from './kit/maths.ts'
import { breathe, glow, soothe } from './kit/music.ts'
import { hiss, noiseBuffer, place, play, setUpSound, whenSoundStarts, type Desk } from './kit/sound.ts'

setUpSound({ tail: 3.2, brightness: 0.24 })

/** How much of the group believes the rumour, from 0 to 1. The music closes in as it spreads. */
export const live = { share: 0 }

/** The F below middle C. */
const HOME = -16

/** Whispering: breath through two filters that never settle. Nobody can make out the words. */
function psst(desk: Desk, when: number, pan: number, gain: number) {
  const { ctx } = desk
  const at = Math.max(when, ctx.currentTime)
  const beats = 3 + Math.floor(Math.random() * 3)
  const end = at + beats * 0.13 + 0.3
  const breath = ctx.createBufferSource()
  breath.buffer = noiseBuffer(ctx, 'pink')
  breath.loop = true
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, at)
  const mouths = [700, 1900].map((freq, i) => {
    const mouth = ctx.createBiquadFilter()
    mouth.type = 'bandpass'
    mouth.Q.value = 2.2
    mouth.frequency.setValueAtTime(freq, at)
    const part = ctx.createGain()
    part.gain.value = i ? 0.7 : 1
    breath.connect(mouth).connect(part).connect(env)
    return mouth
  })
  for (let i = 0; i < beats; i++) {
    const beat = at + i * 0.13
    mouths[0].frequency.setTargetAtTime(between(Math.random, 420, 900), beat, 0.04)
    mouths[1].frequency.setTargetAtTime(between(Math.random, 1300, 2300), beat, 0.04)
    env.gain.setTargetAtTime(gain * between(Math.random, 0.6, 1), beat, 0.03)
    env.gain.setTargetAtTime(gain * 0.12, beat + 0.075, 0.03)
  }
  env.gain.setTargetAtTime(0, end - 0.24, 0.05)
  place(desk, env, { pan, room: 0.35 })
  breath.start(at, Math.random() * 3)
  breath.stop(end)
}

/** Everybody has a note of their own. */
const noteOf = (person: number) => degree(HOME + 12, major5, person % 7)

/** You explain, and it makes sense: a note, and the one it was reaching for. */
export function truth(person: number, pan: number, wait = 0) {
  play((desk) => {
    const now = desk.ctx.currentTime + wait
    mellow(desk, { freq: noteOf(person), gain: 0.1, pan, when: now, room: 0.6 }, 1.4)
    mellow(desk, { freq: noteOf(person + 2), gain: 0.09, pan, when: now + 0.14, room: 0.6 }, 1.9)
  })
}

export function whisper(pan: number, wait: number) {
  play((desk) => psst(desk, desk.ctx.currentTime + wait, pan, 0.42))
}

/** A breath in, and somebody else believes it. */
export function gasp(person: number, pan: number, wait: number) {
  play((desk) => {
    const now = desk.ctx.currentTime + wait
    hiss(desk, { colour: 'pink', freq: 500, to: 1100, q: 0.9, attack: 0.14, decay: 0.12, gain: 0.09, pan, when: now, room: 0.3 })
    mellow(desk, { freq: semitone(HOME - 5 + (person % 3)), gain: 0.12, pan, when: now + 0.12, room: 0.5 }, 0.9)
  })
}

/** Shh. They're asleep. */
export const quiet = (pan: number) =>
  play((desk) => {
    hiss(desk, { colour: 'pink', freq: 1500, to: 1100, q: 0.7, attack: 0.09, decay: 0.34, gain: 0.1, pan, when: desk.ctx.currentTime, room: 0.3 })
  })

/** Somebody yawns and opens their eyes. */
export function wake(pan: number) {
  play((desk) => {
    const now = desk.ctx.currentTime
    hiss(desk, { colour: 'pink', freq: 380, to: 760, q: 1, attack: 0.3, decay: 0.4, gain: 0.07, pan, when: now, room: 0.4 })
    glow(desk, { freq: degree(HOME + 12, major5, 3), when: now + 0.1, length: 2.4, gain: 0.05, pan, room: 0.7 }, 0.4)
  })
}

export function won(voices: number) {
  play((desk) => {
    const now = desk.ctx.currentTime + 0.1
    ;[0, 2, 4, 5, 7, 9].slice(0, 3 + Math.min(3, voices)).forEach((step, i) => mellow(desk, { freq: degree(HOME + 12, major5, step), gain: 0.09, when: now + i * 0.15, pan: (i % 3) * 0.3 - 0.3, room: 0.7 }, 2.2))
    ;[-12, 0, 7, 16].forEach((step, i) => breathe(desk, { freq: semitone(HOME + step), when: now + i * 0.12, length: 6, gain: 0.05, room: 0.6 }, 0.22))
  })
}

export function missed() {
  play((desk) => {
    const now = desk.ctx.currentTime + 0.15
    ;[4, 2, 1].forEach((step, i) => mellow(desk, { freq: degree(HOME, major5, step), gain: 0.1, when: now + i * 0.3, room: 0.6 }, i === 2 ? 2.4 : 1.2))
  })
}

export const press = () => play((desk) => tick(desk))

/** Calm while the truth is winning, and more and more muffled, as if behind a door, when it is not. */
export function startMusic() {
  return whenSoundStarts((desk) => {
    const music = soothe(desk, {
      root: HOME,
      chords: [
        [0, 7, 11, 16],
        [-3, 4, 12, 14],
        [-7, 5, 9, 16],
        [-5, 2, 9, 14],
      ],
      slow: 8.5,
      gain: 0.046,
      hum: 0.036,
      air: 0.014,
      flute: { gain: 0.036, rest: [12, 22] },
      glow: { gain: 0.018, rest: [2, 5], lift: 12 },
      open: 0.56,
    })
    let busy = 0
    const timer = setInterval(() => {
      busy = lerp(busy, clamp(live.share), 0.2)
      music.open(lerp(0.6, 0.2, busy), 2)
    }, 300)
    return () => {
      clearInterval(timer)
      music.stop()
    }
  })
}
