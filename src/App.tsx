import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { burst, Face, type Mood } from './Face.tsx'
import { catching, gather, learning, members, mostSaved, size, sleeping, spreading, type Moment } from './group.ts'
import { Bar } from './kit/Bar.tsx'
import { Icon } from './kit/Icon.tsx'
import { clamp } from './kit/maths.ts'
import { recall, remember } from './kit/memory.ts'
import { Sheet } from './kit/Sheet.tsx'
import { share } from './kit/share.ts'
import { EACH, isDaily, levelAt, LEVELS, placeOf, places, today } from './levels.ts'
import { crowd } from './people.ts'
import { rumours } from './rumours.ts'
import { Scene } from './Scene.tsx'
import * as sound from './sound.ts'

interface Round extends Moment {
  /** How many times the rumour has moved on. */
  spreads: number
}

interface Game {
  number: number
  past: Round[]
  now: Round
  phase: 'choose' | 'telling' | 'spreading' | 'over'
  /** The truth on its way from somebody with a megaphone to their friends. */
  passing: Array<[number, number]>
  /** The page is playing by itself, to show how it's done. */
  showing: boolean
}

const has = (set: number, person: number) => ((set >>> person) & 1) === 1

function start(number: number): Game {
  return { number, past: [], now: { heard: gather(levelAt(number)).starters, told: 0, turn: 0, spreads: 0 }, phase: 'choose', passing: [], showing: false }
}

/** The address says which rumour it is: #12, or #today. */
function linked() {
  const asked = location.hash.slice(1)
  if (asked === 'today') return today()
  const number = Number(asked)
  return Number.isInteger(number) && number >= 1 && number < 1000 ? number : null
}
const address = (number: number) => (number === today() ? '#today' : `#${number}`)

/** What to know before the first turn, the first few times it matters. */
const lessons: Record<number, string> = {
  1: 'Tap someone to tell them the truth. Then everyone who’s heard the rumour tells their friends.',
  2: 'You don’t have to talk to whoever is next in line. Try somebody further away.',
  11: 'Anyone marked 2 only believes it once two friends have said it.',
  21: 'Two people started this one. You can still only talk to one person each turn.',
  31: 'Anyone asleep can’t hear a thing. The number says how many turns until they wake up.',
  41: 'Tell somebody with a megaphone, and they’ll tell all their friends.',
  51: 'Everybody in the valley knows everybody. Take your time.',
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
  /** Whom to tell next while the page shows how it's done. */
  const script = useRef<number[]>([])

  const { number, past, now, phase, passing, showing } = game
  const level = levelAt(number)
  const group = useMemo(() => gather(level), [level])
  const people = useMemo(() => crowd(level.seed, level.people), [level])
  const layout = useMemo(() => arrange(group.spots, box), [group, box])

  const place = placeOf(number)
  const everyone = (1 << level.people) - 1
  const risk = catching(group, now.heard, now.told, now.turn)
  const dozing = sleeping(group, now.turn)
  const saved = level.people - size(now.heard)
  const perfect = saved >= level.best
  const story = rumours[(number - 1) % rumours.length]

  useEffect(() => sound.startMusic(), [])
  useEffect(() => {
    sound.live.share = phase === 'over' ? 0 : size(now.heard) / level.people
  }, [now, phase, level])
  useEffect(() => {
    // Tomorrow the rumour of the day is another one, so that isn't where to carry on.
    if (!isDaily(number)) remember('rumour-level', number)
    history.replaceState(null, '', address(number))
  }, [number])
  useEffect(() => {
    // The browser's own bar takes the colour of the page.
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.querySelector('.page')!).getPropertyValue('--ground').trim())
  }, [place])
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
    script.current = []
  }

  const later = (ms: number, act: () => void) => timers.current.push(window.setTimeout(act, ms))

  function choose(next: number) {
    sound.press()
    setChoosing(false)
    open(next)
  }

  function open(next: number) {
    hush()
    setShared(false)
    setGame(start(next))
  }

  const pan = (person: number) => (layout && box.width ? (layout.places[person][0] / box.width) * 1.5 - 0.75 : 0)

  function finish(round: Round, shown: boolean) {
    const kept = level.people - size(round.heard)
    setGame((g) => ({ ...g, phase: 'over' }))
    if (kept >= level.best) sound.won(kept)
    else sound.missed()
    if (shown) return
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
    if (has(sleeping(group, round.turn), person)) {
      sound.quiet(pan(person))
      return
    }
    const news = learning(group, round.heard, round.told, round.turn, person)
    const others = members(news & ~(1 << person))
    const loud = members(news & group.helpers)
    const game: Game = {
      ...from,
      past: [...from.past, round],
      now: { ...round, told: round.told | (1 << person) },
      phase: 'telling',
      passing: others.map((one) => [loud.find((helper) => has(group.friends[helper], one))!, one]),
    }
    const told = { ...round, told: round.told | news }
    sound.truth(person, pan(person))
    setGame(game)
    if (!others.length) {
      spread({ ...game, now: told }, 0)
      return
    }
    later(560, () => {
      setGame({ ...game, now: told, passing: [] })
      others.forEach((one, i) => i < 6 && sound.truth(one, pan(one), i * 0.07))
      spread({ ...game, now: told, passing: [] }, 260)
    })
  }

  /** The rumour's half of a turn. */
  function spread(game: Game, pause: number) {
    const told = game.now
    if (!spreading(group, told.heard, told.told)) {
      later(pause + 650, () => finish(told, game.showing))
      return
    }
    const next = catching(group, told.heard, told.told, told.turn)
    if (next)
      later(pause + 430, () => {
        setGame({ ...game, phase: 'spreading' })
        members(next).forEach((one, i) => i < 4 && sound.whisper(pan(one), i * 0.07))
      })
    later(pause + (next ? 900 : 620), () => {
      const after: Round = { heard: told.heard | next, told: told.told, turn: told.turn + 1, spreads: told.spreads + (next ? 1 : 0) }
      const settled: Game = { ...game, now: after, phase: 'choose' }
      const still = sleeping(group, after.turn)
      members(next).forEach((one, i) => i < 5 && sound.gasp(one, pan(one), i * 0.075))
      members(sleeping(group, told.turn) & ~still)
        .slice(0, 2)
        .forEach((one) => sound.wake(pan(one)))
      if (!spreading(group, after.heard, after.told)) {
        setGame({ ...settled, phase: 'telling' })
        later(900, () => finish(after, game.showing))
      } else if (!(everyone & ~(after.heard | after.told | still))) {
        // Everybody who's awake has heard one or the other, so the turn passes by itself.
        setGame({ ...settled, phase: 'telling' })
        spread({ ...settled, phase: 'telling' }, 300)
      } else {
        setGame(settled)
        const [eager] = script.current.length ? script.current.splice(0, 1) : [waiting.current]
        waiting.current = null
        if (game.showing) later(700, () => eager !== null && tell(eager, settled))
        else if (eager !== null) tell(eager, settled)
      }
    })
  }

  /** Plays it perfectly, slowly enough to follow. */
  function show() {
    const solved = mostSaved(group)
    if (!solved) return
    hush()
    sound.press()
    const first: Game = { ...start(number), showing: true }
    setGame(first)
    const [opening, ...rest] = solved.way
    script.current = rest
    later(900, () => tell(opening, first))
  }

  function undo() {
    if (!past.length) return
    hush()
    setShared(false)
    sound.press()
    setGame({ ...game, past: past.slice(0, -1), now: past[past.length - 1], phase: 'choose', passing: [] })
  }

  async function pass() {
    const url = location.href.split('#')[0] + address(number)
    const which = number === today() ? `Rumour, ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}: ` : ''
    const done = await share(`${which}I kept ${saved} of ${level.people} friends out of it. ${perfect ? 'Can you match that?' : 'Can you do better?'}`, url)
    if (done === 'copied') {
      setShared(true)
      setTimeout(() => setShared(false), 2400)
    }
  }

  const waves = size(risk)
  let note: string
  if (phase === 'over' && showing) note = `That’s how to keep ${saved} of ${level.people} out of it. Your turn.`
  else if (phase === 'over') note = `${saved} of ${level.people} never believed it. ${perfect ? 'Nobody could do better.' : `${level.best} is possible.`}`
  else if (showing) note = 'Watch who gets told, and when.'
  else if (!past.length && lessons[number]) note = lessons[number]
  else if (!waves) note = dozing && spreading(group, now.heard, now.told) ? 'Quiet for now, but somebody’s about to wake up.' : 'It has nowhere left to go.'
  else note = waves === 1 ? 'One friend is about to hear it.' : `${waves} friends are about to hear it. You can talk to one.`

  const mood = (person: number): Mood =>
    has(now.heard, person) ? 'heard' : has(now.told, person) ? 'told' : has(dozing, person) && phase !== 'over' ? 'asleep' : has(risk, person) && phase !== 'over' ? 'uneasy' : 'easy'
  const described = { easy: 'hasn’t heard it', uneasy: 'about to hear it', heard: 'believes the rumour', told: 'knows the truth', asleep: 'asleep' }
  const title = number === today() ? 'Today' : number <= LEVELS ? `${number}` : isDaily(number) ? 'Another day' : `No. ${number}`

  return (
    <div className={`page ${phase}`} data-place={place}>
      <Scene place={place} />
      <Bar name="Rumour">
        <button type="button" className="count" onClick={() => setChoosing(true)} aria-label={`${number <= LEVELS ? `Rumour ${number}` : title}. Choose another`}>
          <span>
            {title}
            {number <= LEVELS && <span className="of"> of {LEVELS}</span>}
          </span>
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
              {passing.map(([from, to]) => (
                <span
                  key={`truth ${to}`}
                  className="flying truly"
                  style={{ '--x1': `${layout.places[from][0]}px`, '--y1': `${layout.places[from][1]}px`, '--x2': `${layout.places[to][0]}px`, '--y2': `${layout.places[to][1]}px` } as CSSProperties}
                />
              ))}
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
                const loud = has(group.helpers, i)
                const naps = feeling === 'asleep' ? group.asleep[i] - now.turn : 0
                return (
                  <button
                    key={person.name}
                    type="button"
                    className={`person ${feeling}`}
                    aria-disabled={feeling === 'heard' || feeling === 'told' || feeling === 'asleep' || phase === 'over' || showing}
                    aria-label={`${person.name}, ${described[feeling]}${naps ? ` for ${naps === 1 ? '1 more turn' : `${naps} more turns`}` : ''}${doubt && feeling !== 'heard' && feeling !== 'told' ? `, needs to hear it from ${doubt} more` : ''}${loud ? ', has a megaphone' : ''}. ${size(group.friends[i])} friends`}
                    style={{ '--x': `${layout.places[i][0]}px`, '--y': `${layout.places[i][1]}px`, '--i': i } as CSSProperties}
                    onClick={() => !showing && tell(i, game)}
                  >
                    <Face person={person} mood={feeling} needs={doubt} naps={naps} loud={loud} />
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
            {showing ? (
              phase === 'over' ? (
                <>
                  <button type="button" className="main" onClick={() => (sound.press(), open(number))}>
                    Try it yourself
                  </button>
                  <button type="button" onClick={show}>
                    Show me again
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => (sound.press(), open(number))}>
                  Stop
                </button>
              )
            ) : phase === 'over' ? (
              perfect ? (
                <>
                  <button type="button" className="main" onClick={() => (sound.press(), open(isDaily(number) ? recall('rumour-level', 1) : number + 1))}>
                    {isDaily(number) ? 'More rumours' : 'Next rumour'}
                  </button>
                  <button type="button" onClick={() => (sound.press(), open(number))}>
                    Play again
                  </button>
                  <button type="button" className="round" aria-label="Share" title="Share" onClick={pass}>
                    <Icon name={shared ? 'check' : 'share'} />
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="main" onClick={() => (sound.press(), open(number))}>
                    Try again
                  </button>
                  <button type="button" onClick={show}>
                    Show me how
                  </button>
                  <button type="button" className="round" aria-label="Next rumour" title="Next rumour" onClick={() => (sound.press(), open(isDaily(number) ? recall('rumour-level', 1) : number + 1))}>
                    <Icon name="right" />
                  </button>
                </>
              )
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
        <button type="button" className="daily" aria-current={number === today()} onClick={() => choose(today())}>
          <b>Today’s rumour</b>
          <span>{today() in results ? `You kept ${results[today()]} of ${levelAt(today()).people} out of it` : 'The same one for everybody, and a new one tomorrow'}</span>
        </button>
        {places.map((one, p) => {
          const numbers = Array.from({ length: EACH }, (_, i) => p * EACH + i + 1)
          const stars = numbers.filter((n) => results[n] >= levelAt(n).best).length
          return (
            <section key={one.id} className="chapter">
              <h3>
                {one.name}
                {stars > 0 && <small>{stars === EACH ? 'every star' : stars === 1 ? '1 star' : `${stars} stars`}</small>}
              </h3>
              <ol className="levels" data-place={one.id}>
                {numbers.map((n) => {
                  const top = results[n] >= levelAt(n).best
                  return (
                    <li key={n}>
                      <button type="button" className={top ? 'top' : n in results ? 'tried' : ''} aria-current={n === number} aria-label={`Rumour ${n}${top ? ', best result' : n in results ? ', played' : ''}`} onClick={() => choose(n)}>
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
            </section>
          )
        })}
        <p>A star means nobody could have done better. After number {LEVELS} there are always more.</p>
      </Sheet>

      <Sheet open={about} title="How it spreads" onClose={() => setAbout(false)}>
        <p>Each turn you tell one person the truth. They won’t believe the rumour, and they won’t pass it on.</p>
        <p>Then everyone who’s heard it tells every friend they’re joined to by a line. It ends when nobody new can hear it.</p>
        <ul>
          <li>Anyone marked 2 waits until two friends have said it.</li>
          <li>Anyone asleep hears nothing, true or not. The number says how many turns until they wake.</li>
          <li>Anyone with a megaphone passes the truth on to all their friends as soon as you tell them.</li>
        </ul>
        <p>You don’t have to talk to whoever is next in line. Somebody further away is often a better choice.</p>
        <p>Mathematicians call this the firefighter problem, and they use it to study how to stop fires and diseases as well as gossip.</p>
      </Sheet>
    </div>
  )
}
