import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { burst, Face, type Mood } from './Face.tsx'
import { catching, gather, members, size } from './group.ts'
import { Bar } from './kit/Bar.tsx'
import { Icon } from './kit/Icon.tsx'
import { clamp } from './kit/maths.ts'
import { recall, remember } from './kit/memory.ts'
import { Sheet } from './kit/Sheet.tsx'
import { share } from './kit/share.ts'
import { levelAt, LEVELS } from './levels.ts'
import { crowd } from './people.ts'
import { rumours } from './rumours.ts'
import * as sound from './sound.ts'

interface Round {
  /** Sets of people, as bits. */
  heard: number
  told: number
  /** How many times the rumour has moved on. */
  spreads: number
}

interface Game {
  number: number
  past: Round[]
  now: Round
  phase: 'choose' | 'telling' | 'spreading' | 'over'
}

const has = (set: number, person: number) => ((set >>> person) & 1) === 1

function start(number: number): Game {
  return { number, past: [], now: { heard: gather(levelAt(number)).starters, told: 0, spreads: 0 }, phase: 'choose' }
}

function linked() {
  const asked = Number(location.hash.slice(1))
  return Number.isInteger(asked) && asked >= 1 && asked < 1000 ? asked : null
}

/** The size of an element, kept up to date. */
function useBox() {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current!
    const measure = () => setBox({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, box] as const
}

/** Fits the crowd to the board. On tall screens everyone turns a quarter, so there's always room. */
function arrange(spots: Array<[number, number]>, { width, height }: { width: number; height: number }) {
  if (!width || !height) return null
  const tall = height > width
  const [w, h] = [Math.min(width, height * 1.8), Math.min(height, width * 1.8)]
  let face = 56
  let places: Array<[number, number]> = []
  for (let round = 0; round < 4; round++) {
    const inset = face / 2 + 5
    places = spots.map(([a, b]) => {
      const [x, y] = tall ? [b, a] : [a, b]
      return [(width - w) / 2 + inset + x * (w - inset * 2), (height - h) / 2 + inset + y * (h - inset * 2)]
    })
    let near = Infinity
    for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) near = Math.min(near, Math.hypot(places[i][0] - places[j][0], places[i][1] - places[j][1]))
    face = clamp(near * 0.74, 40, Math.max(104, Math.min(w, h) * 0.24))
  }
  return { face, places }
}

const star = 'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9Z'

export default function App() {
  const [game, setGame] = useState(() => start(linked() ?? recall('rumour-level', 1)))
  const [results, setResults] = useState<Record<number, number>>(() => recall('rumour-results', {}))
  const [choosing, setChoosing] = useState(false)
  const [about, setAbout] = useState(false)
  const [shared, setShared] = useState(false)
  const [board, box] = useBox()
  const timers = useRef<number[]>([])
  const waiting = useRef<number | null>(null)

  const { number, past, now, phase } = game
  const level = levelAt(number)
  const group = useMemo(() => gather(level), [level])
  const people = useMemo(() => crowd(level.seed, level.people), [level])
  const layout = useMemo(() => arrange(group.spots, box), [group, box])

  const risk = catching(group, now.heard, now.told)
  const saved = level.people - size(now.heard)
  const perfect = saved >= level.best
  const story = rumours[(number - 1) % rumours.length]

  useEffect(() => sound.startMusic(), [])
  useEffect(() => {
    sound.live.share = phase === 'over' ? 0 : size(now.heard) / level.people
  }, [now, phase, level])
  useEffect(() => {
    remember('rumour-level', number)
    history.replaceState(null, '', `#${number}`)
  }, [number])
  useEffect(() => {
    const list = timers.current
    const jump = () => {
      const asked = linked()
      if (asked) open(asked)
    }
    addEventListener('hashchange', jump)
    return () => {
      removeEventListener('hashchange', jump)
      list.forEach(clearTimeout)
    }
  }, [])

  function hush() {
    timers.current.forEach(clearTimeout)
    timers.current.length = 0
    waiting.current = null
  }

  const later = (ms: number, act: () => void) => timers.current.push(window.setTimeout(act, ms))

  function open(next: number) {
    hush()
    setShared(false)
    setGame(start(next))
  }

  const pan = (person: number) => (layout && box.width ? (layout.places[person][0] / box.width) * 1.5 - 0.75 : 0)

  function finish(round: Round) {
    const kept = level.people - size(round.heard)
    setGame((g) => ({ ...g, phase: 'over' }))
    if (kept >= level.best) sound.won(kept)
    else sound.missed()
    setResults((before) => {
      const after = { ...before, [number]: Math.max(before[number] ?? 0, kept) }
      remember('rumour-results', after)
      return after
    })
  }

  /** One turn: you tell somebody the truth, then everyone who believes the rumour passes it on. */
  function tell(person: number, from: Game) {
    const round = from.now
    if (from.phase === 'over' || has(round.heard | round.told, person)) return
    if (from.phase !== 'choose') {
      waiting.current = person
      return
    }
    const told = { ...round, told: round.told | (1 << person) }
    const game: Game = { number: from.number, past: [...from.past, round], now: told, phase: 'telling' }
    const next = catching(group, told.heard, told.told)
    sound.truth(person, pan(person))
    setGame(game)
    if (!next) {
      later(650, () => finish(told))
      return
    }
    later(430, () => {
      setGame({ ...game, phase: 'spreading' })
      members(next).forEach((one, i) => i < 4 && sound.whisper(pan(one), i * 0.07))
    })
    later(900, () => {
      const after = { heard: told.heard | next, told: told.told, spreads: told.spreads + 1 }
      const settled: Game = { ...game, now: after, phase: 'choose' }
      members(next).forEach((one, i) => i < 5 && sound.gasp(one, pan(one), i * 0.075))
      setGame(settled)
      if (!catching(group, after.heard, after.told)) {
        setGame({ ...settled, phase: 'telling' })
        later(900, () => finish(after))
      } else if (waiting.current !== null) {
        const eager = waiting.current
        waiting.current = null
        tell(eager, settled)
      }
    })
  }

  function undo() {
    if (!past.length) return
    hush()
    setShared(false)
    sound.press()
    setGame({ number, past: past.slice(0, -1), now: past[past.length - 1], phase: 'choose' })
  }

  async function pass() {
    const url = `${location.href.split('#')[0]}#${number}`
    const done = await share(`I kept ${saved} of ${level.people} friends out of a rumour. ${perfect ? 'Can you match that?' : 'Can you do better?'}`, url)
    if (done === 'copied') {
      setShared(true)
      setTimeout(() => setShared(false), 2400)
    }
  }

  const waves = size(risk)
  let note: string
  if (phase === 'over') note = `${saved} of ${level.people} never believed it. ${perfect ? 'Nobody could do better.' : `${level.best} is possible.`}`
  else if (number === 1 && !past.length) note = 'Tap someone to tell them the truth. Then everyone who’s heard the rumour tells their friends.'
  else if (level.doubters && !past.length && number < 14) note = 'Anyone marked 2 only believes it once two friends have said it.'
  else if (level.starters === 2 && !past.length && number < 20) note = 'Two people started this one. You can still only talk to one person each turn.'
  else if (!waves) note = 'It has nowhere left to go.'
  else note = waves === 1 ? 'One friend is about to hear it.' : `${waves} friends are about to hear it. You can talk to one.`

  const mood = (person: number): Mood => (has(now.heard, person) ? 'heard' : has(now.told, person) ? 'told' : has(risk, person) && phase !== 'over' ? 'uneasy' : 'easy')
  const described = { easy: 'hasn’t heard it', uneasy: 'about to hear it', heard: 'believes the rumour', told: 'knows the truth' }

  return (
    <div className={`page ${phase}`}>
      <Bar name="Rumour">
        <button type="button" className="count" onClick={() => setChoosing(true)} aria-label={`Rumour ${number}. Choose another`}>
          {number <= LEVELS ? (
            <span>
              {number}
              <span className="of"> of {LEVELS}</span>
            </span>
          ) : (
            `No. ${number}`
          )}
          <Icon name="more" />
        </button>
        <button type="button" className="tool" aria-label="How to play" title="How to play" onClick={() => setAbout(true)}>
          <Icon name="help" />
        </button>
      </Bar>

      <main className="table">
        <div className="story">
          <p className="said" key={`${number} ${now.spreads}`}>
            {story[Math.min(now.spreads + 1, story.length - 1)]}
          </p>
          <p className="truth">
            <b>The truth:</b> {story[0]}
          </p>
        </div>

        <div className="board" ref={board}>
          {layout && (
            <div className="crowd" key={number} style={{ '--face': `${layout.face}px` } as CSSProperties}>
              <svg className="links" aria-hidden="true">
                {group.links.map(([a, b]) => {
                  // Lines run from whoever knows to whoever doesn't, so the dashes move the right way.
                  const [from, to] = has(now.heard, b) && !has(now.heard, a) ? [b, a] : [a, b]
                  const [[x1, y1], [x2, y2]] = [layout.places[from], layout.places[to]]
                  const bend = ((a * 7 + b * 13) % 5) - 2
                  const way = has(now.heard, from) ? (has(now.heard, to) ? 'known' : has(now.told, to) ? 'shut' : has(risk, to) ? 'live' : 'half') : 'quiet'
                  return <path key={`${a} ${b}`} className={way} d={`M${x1} ${y1}Q${(x1 + x2) / 2 - (y2 - y1) * 0.035 * bend} ${(y1 + y2) / 2 + (x2 - x1) * 0.035 * bend} ${x2} ${y2}`} />
                })}
              </svg>
              {phase === 'spreading' &&
                group.links.flatMap(([a, b]) =>
                  [
                    [a, b],
                    [b, a],
                  ]
                    .filter(([from, to]) => has(now.heard, from) && has(risk, to))
                    .map(([from, to]) => (
                      <span
                        key={`${from} ${to}`}
                        className="flying"
                        style={{ '--x1': `${layout.places[from][0]}px`, '--y1': `${layout.places[from][1]}px`, '--x2': `${layout.places[to][0]}px`, '--y2': `${layout.places[to][1]}px` } as CSSProperties}
                      />
                    )),
                )}
              {people.map((person, i) => {
                const feeling = mood(i)
                const doubt = has(group.doubters, i) ? Math.max(1, 2 - size(group.friends[i] & now.heard)) : 0
                return (
                  <button
                    key={person.name}
                    type="button"
                    className={`person ${feeling}`}
                    aria-disabled={feeling === 'heard' || feeling === 'told' || phase === 'over'}
                    aria-label={`${person.name}, ${described[feeling]}${doubt && feeling !== 'heard' && feeling !== 'told' ? `, needs to hear it from ${doubt} more` : ''}. ${size(group.friends[i])} friends`}
                    style={{ '--x': `${layout.places[i][0]}px`, '--y': `${layout.places[i][1]}px`, '--i': i } as CSSProperties}
                    onClick={() => tell(i, game)}
                  >
                    <Face person={person} mood={feeling} needs={doubt} />
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="foot">
          <p className="note" role="status">
            {note}
          </p>
          <div className="buttons">
            {phase === 'over' ? (
              <>
                <button type="button" className={perfect ? 'main' : ''} onClick={() => (sound.press(), open(number + 1))}>
                  Next rumour
                </button>
                <button type="button" className={perfect ? '' : 'main'} onClick={() => (sound.press(), open(number))}>
                  {perfect ? 'Play again' : 'Try again'}
                </button>
                <button type="button" className="round" aria-label="Share" title="Share" onClick={pass}>
                  <Icon name={shared ? 'check' : 'share'} />
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={undo} disabled={!past.length}>
                  <Icon name="undo" />
                  Undo
                </button>
                <button type="button" onClick={() => (sound.press(), open(number))} disabled={!past.length}>
                  Start again
                </button>
              </>
            )}
          </div>
          <p className="hush" role="status">
            {shared ? 'Copied' : ''}
          </p>
        </div>
      </main>

      <svg className="hush" aria-hidden="true">
        <clipPath id="in-circle">
          <path d="M-20-20H120V56H96.6A47 47 0 0 1 3.4 56H-20Z" />
        </clipPath>
        <clipPath id="in-burst">
          <path d={burst} />
          <path d="M-20-20H120V50H-20Z" />
        </clipPath>
      </svg>

      <Sheet open={choosing} title="Choose a rumour" onClose={() => setChoosing(false)}>
        <ol className="levels">
          {Array.from({ length: Math.max(LEVELS, number) }, (_, i) => i + 1)
            .filter((n) => n <= LEVELS || n === number)
            .map((n) => {
              const top = n in results && results[n] >= levelAt(n).best
              return (
                <li key={n}>
                  <button
                    type="button"
                    className={top ? 'top' : n in results ? 'tried' : ''}
                    aria-current={n === number}
                    aria-label={`Rumour ${n}${top ? ', best result' : n in results ? ', played' : ''}`}
                    onClick={() => {
                      sound.press()
                      setChoosing(false)
                      open(n)
                    }}
                  >
                    {top && (
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d={star} />
                      </svg>
                    )}
                    {n}
                  </button>
                </li>
              )
            })}
        </ol>
        <p>A star means nobody could have done better. After number {LEVELS} there are always more.</p>
      </Sheet>

      <Sheet open={about} title="How it spreads" onClose={() => setAbout(false)}>
        <p>Each turn you tell one person the truth. They won’t believe the rumour, and they won’t pass it on.</p>
        <p>Then everyone who’s heard it tells every friend they’re joined to by a line. It ends when nobody new can hear it.</p>
        <p>Anyone marked 2 waits until two friends have said it.</p>
        <p>You don’t have to talk to whoever is next in line. Somebody further away is often a better choice.</p>
        <p>Mathematicians call this the firefighter problem, and they use it to study how to stop fires and diseases as well as gossip.</p>
      </Sheet>
    </div>
  )
}
