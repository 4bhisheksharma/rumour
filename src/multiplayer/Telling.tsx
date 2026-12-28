import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from '../Board.tsx'
import { catching, size } from '../group.ts'
import { clamp } from '../kit/maths.ts'
import { useLayout } from '../layout.ts'
import { places } from '../levels.ts'
import { crowd } from '../people.ts'
import { rumours } from '../rumours.ts'
import { Scene } from '../Scene.tsx'
import * as sound from '../sound.ts'
import { advise, friendsFor, MOST, replay } from './gossip.ts'
import { beginsAt, type Playing } from './rooms/game.ts'
import { facing, type Move } from './rooms/room.ts'
import { useNow } from './rooms/useNow.ts'

/** Anywhere but after dark, where nobody's awake enough to argue. */
const PLACES = places.filter(({ id }) => id !== 'night')
/** How long there is for a turn, in milliseconds. */
const LIMIT = 30000

/** One group of friends. One player spreads a rumour through it, and the other tells people the truth. Then they swap. */
export function Telling({ room, round, over, other }: Playing) {
  const { me } = room
  const { match, seed } = round
  const [{ group, seed: faces }] = useState(() => friendsFor(seed))
  const people = useMemo(() => crowd(faces, group.people), [faces, group])
  const place = PLACES[seed % PLACES.length].id
  const { board, layout, pan } = useLayout(group)
  const [moves, setMoves] = useState<Move[] | null>(null)
  // The page shows one thing after another, even when they arrive together.
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<{ moves: number; people: number[] }>({ moves: 0, people: [] })
  const now = useNow(room, 200)

  const frames = useMemo(() => replay(group, round.first, moves ?? []), [group, round.first, moves])
  const frame = frames[Math.min(at, frames.length - 1)]
  const next = at < frames.length - 1 ? frames[at + 1] : null
  const begun = now >= beginsAt(round)
  const truth = frame.truth === me
  const mine = !next && begun && !over && moves !== null && ((frame.to === 'truth' && truth) || (frame.to === 'gossip' && !truth))
  const { heard, told, turn } = frame.now
  const risk = catching(group, heard, told, turn)
  const everyone = (1 << group.people) - 1
  const chosen = picked.moves === (moves?.length ?? 0) ? picked.people : []
  const story = rumours[seed % rumours.length]

  useEffect(() => {
    let fresh = true
    return room.watchMoves(match, (all) => {
      // Coming back after a reload, there's no need to watch it all again.
      if (fresh && all.length) setAt(replay(group, round.first, all).length - 1)
      fresh = false
      setMoves(all)
    })
  }, [room, match, group, round.first])

  // On to the next thing, and what it sounds like.
  const ear = useRef(pan)
  useEffect(() => {
    ear.current = pan
  })
  useEffect(() => {
    if (!next) return
    const wait = frame.to === 'rest' ? 5200 : next.fell.length ? 800 : next.told.length > 1 ? 560 : 60
    const whispers = next.fell.length ? setTimeout(() => next.fell.forEach((one, i) => sound.whisper(ear.current(one), i * 0.07)), 60) : 0
    const timer = setTimeout(() => {
      next.told.slice(0, 6).forEach((one, i) => sound.truth(one, ear.current(one), i * 0.07))
      next.fell.forEach((one, i) => sound.gasp(one, ear.current(one), i * 0.08))
      setAt((n) => n + 1)
    }, wait)
    return () => {
      clearTimeout(timer)
      clearTimeout(whispers)
    }
  }, [next, frame])

  const flying = next?.fell.length ? next.fell.reduce((set, one) => set | (1 << one), 0) : 0
  // A turn begins when the last one has been seen.
  const last = moves?.length ? moves[moves.length - 1].at : 0
  const opens = Math.max(last + (frame.moves === (moves?.length ?? 0) && frame.half && !frame.now.turn && !told ? 7500 : 2200), beginsAt(round))
  const left = opens + LIMIT - now

  function send(list: number[]) {
    setPicked({ moves: 0, people: [] })
    room.move(list.join(' '), String(moves!.length).padStart(3, '0'))
  }

  function pick(person: number) {
    if (!mine) return
    if (frame.to === 'truth') return send([person])
    sound.press()
    const list = chosen.includes(person) ? chosen.filter((one) => one !== person) : [...chosen, person]
    if (list.length === MOST) send(list)
    else setPicked({ moves: moves!.length, people: list })
  }

  // Out of time: somebody has to say something.
  const late = mine && left <= 0
  useEffect(() => {
    if (!late || (frame.to !== 'truth' && frame.to !== 'gossip')) return
    const advice = advise(group, frame.now, frame.to)
    room.move((frame.to === 'gossip' ? [...new Set([...chosen, ...advice])].slice(0, MOST) : advice).join(' '), String(moves!.length).padStart(3, '0'))
    // Once for each turn, whatever has been picked by then.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [late, frame])

  const done = frame.to === 'over' && !next
  const { a, b } = frame.reached
  useEffect(() => {
    if (!done || over) return
    const timer = setTimeout(() => room.finish(a > b ? 'a' : b > a ? 'b' : 'draw', `${a} ${b}`), 2600)
    return () => clearTimeout(timer)
  }, [done, over, a, b, room])

  const won = over?.won
  useEffect(() => {
    if (won) (won === me ? () => sound.won(4) : sound.missed)()
  }, [won, me])
  useEffect(() => {
    sound.live.share = done ? 0 : size(heard) / group.people
  }, [heard, done, group])
  useEffect(() => {
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.querySelector('.telling')!).getPropertyValue('--ground').trim())
  }, [])

  const reached = size(heard)
  let note: string
  if (frame.to === 'rest') note = truth ? `${other}’s rumour reached ${reached}. Now it’s your turn to spread one.` : `Your rumour reached ${reached}. Now ${other} spreads one, and you tell the truth.`
  else if (frame.to === 'over') note = truth ? `${other}’s rumour reached ${reached}.` : `Your rumour reached ${reached}.`
  else if (next) note = next.fell.length ? 'It’s spreading.' : ''
  else if (mine && frame.to === 'truth') note = 'Your turn. Tell somebody the truth before they hear it.'
  else if (mine) note = chosen.length ? 'And one more.' : `Your turn. Pick ${MOST} people to hear it next.`
  else note = frame.to === 'truth' ? `${other} is telling somebody the truth.` : `${other} is choosing who hears it next.`

  return (
    <div className={`telling${frame.to === 'rest' || frame.to === 'over' ? ' over' : ''}`} data-place={place}>
      <Scene place={place} />
      <div className="table" hidden={over !== null || !begun}>
        <div className="story">
          <p className="said" key={`${frame.half} ${turn}`}>
            {story[Math.min(turn + 1, story.length - 1)]}
          </p>
          <p className="truth">
            <b>{truth ? 'You tell the truth:' : 'You spread the rumour.'}</b> {truth ? story[0] : `The truth: ${story[0]}`}
          </p>
        </div>
        <div className="board" ref={board}>
          {layout && (
            <Board
              key={frame.half}
              layout={layout}
              group={group}
              people={people}
              now={frame.now}
              passing={next ? next.told.slice(1).map((one) => [next.told[0], one]) : []}
              spreading={flying}
              over={frame.to === 'rest' || frame.to === 'over'}
              closed={!mine}
              open={frame.to === 'gossip' ? risk : everyone & ~(heard | told)}
              picked={chosen.reduce((set, one) => set | (1 << one), 0)}
              onPick={pick}
            />
          )}
        </div>
        <div className="foot">
          <p className="note" role="status">
            {note}
          </p>
          <div className="fuse" data-off={next !== null || frame.to === 'rest' || frame.to === 'over' || undefined} role="timer" aria-label={`${Math.ceil(clamp(left, 0, LIMIT) / 1000)} seconds left`}>
            <i style={{ transform: `scaleX(${clamp(left / LIMIT)})` }} />
          </div>
          <p className="tally">
            <span>
              Your rumour <b>{frame.reached[me] || '–'}</b>
            </span>
            <span>
              {other}’s rumour <b>{frame.reached[facing(me)] || '–'}</b>
            </span>
          </p>
        </div>
      </div>
    </div>
  )
}
