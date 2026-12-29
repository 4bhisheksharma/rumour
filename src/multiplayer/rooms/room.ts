import { get, goOffline, goOnline, onDisconnect, onValue, push, ref, remove, runTransaction, serverTimestamp, set, update } from 'firebase/database'
import { recall, remember } from '../../kit/memory.ts'
import { connect, tab, type Line } from './firebase.ts'

/** The two places in a room. Whoever makes it sits at `a`. */
export type Seat = 'a' | 'b'
export const facing = (seat: Seat): Seat => (seat === 'a' ? 'b' : 'a')

export type GameId = 'echo' | 'half' | 'heavier' | 'rumour' | 'chiya' | 'sangai'

export interface Person {
  uid: string
  tab: string
  name: string
  /** When the connection was lost, or 0 while they're here. */
  away: number
  /** The match they're ready for, and who they agreed goes first in it. */
  ready: number
  pick: Seat
  /** The way of playing they agreed to, in games that have more than one. */
  mode?: string
  /** The last secret turn they've taken: a hundred for each match, and one for each step. */
  played: number
}

export interface Round {
  match: number
  step: number
  /** Both sides build the same maze, shapes, weights or crowd from this. */
  seed: number
  /** Who has the first role. */
  first: Seat
  /** The way it's played, in games that have more than one. */
  mode?: string
  at: number
}

export interface Over {
  won: Seat | 'draw'
  how: string
  a: string
  b: string
}

export interface Move {
  key: string
  by: Seat
  what: string
  at: number
}

export type People = Partial<Record<Seat, Person>>

export interface State {
  people: People
  first: string | null
  mode: string | null
  round: Round | null
  over: Readonly<Record<string, Over>>
  /** Whether this browser is connected. */
  online: boolean
  /** The seat has gone to another tab or person. */
  lost: boolean
}

/** `offline` is the visitor's own connection, and `ours` is everything else that keeps a room from opening. */
export type Trouble = 'none' | 'full' | 'offline' | 'ours'
export class RoomError extends Error {
  trouble: Trouble
  constructor(trouble: Trouble) {
    super(trouble)
    this.trouble = trouble
  }
}

/** No vowels, so a code never spells anything, and nothing that looks like something else. */
const LETTERS = 'BCDFGHJKMNPQRSTVWXYZ23456789'
export const LONG = 5
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(LONG)), (n) => LETTERS[n % LETTERS.length]).join('')
/** What somebody typed or pasted, as a code. A whole link works too. */
export const tidy = (text: string) =>
  [...text.slice(text.lastIndexOf('#') + 1).toUpperCase()]
    .filter((letter) => LETTERS.includes(letter))
    .slice(0, LONG)
    .join('')

/** Nobody plays for this long, so a room that's older can be used again. */
const OLD = 12 * 3600 * 1000
/** Somebody who's been away this long can be replaced. The rules say the same. */
const GONE = 60000

const denied = (error: unknown) => /permission.denied/i.test(String((error as Error).message ?? error))

function within<T>(work: Promise<T>, ms = 15000): Promise<T> {
  return Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new RoomError('offline')), ms))])
}

async function call(anew = false) {
  try {
    const line = await within(connect(anew))
    goOnline(line.live)
    return line
  } catch (error) {
    throw new RoomError(error instanceof RoomError || !navigator.onLine || /network|timeout/i.test(String((error as { code?: string }).code)) ? 'offline' : 'ours')
  }
}

/** Free connections are few, so nobody holds one without being in a room. */
const hangUp = (line: Line) => goOffline(line.live)

const seated = (uid: string, name: string) => ({ uid, tab, name, away: 0, ready: 0, pick: 'a' as Seat, played: 0 })

export async function makeRoom(game: GameId, name: string): Promise<Room> {
  const line = await call()
  for (let go = 0; go < 5; go++) {
    const code = newCode()
    try {
      await within(update(ref(line.live), { [`rooms/${game}/${code}`]: { made: serverTimestamp(), seats: { a: seated(line.uid, name) } }, [`hands/${game}/${code}`]: null }))
      return await sit(line, game, code, 'a')
    } catch (error) {
      // Somebody else is using that code.
      if (denied(error)) continue
      hangUp(line)
      throw new RoomError('offline')
    }
  }
  // Nobody is refused five times over by chance.
  hangUp(line)
  throw new RoomError('ours')
}

/** Rooms this browser sat down in and hasn't left. */
const kept = () => recall<string[]>('rooms', [])
const sat = (code: string) => remember('rooms', [...kept().filter((one) => one !== code), code].slice(-40))
const stood = (code: string) => remember('rooms', kept().filter((one) => one !== code))

/** Gives up the places this player still has, in rooms that were closed without leaving them. */
export async function clearRooms(game: GameId) {
  const codes = kept()
  if (!codes.length) return
  const line = await call()
  try {
    for (const code of codes) {
      const base = `rooms/${game}/${code}`
      try {
        const seats = ((await within(get(ref(line.live, `${base}/seats`)))).val() ?? {}) as People
        const mine = (['a', 'b'] as const).find((seat) => seats[seat]?.uid === line.uid)
        // It's open in another tab.
        if (mine && !seats[mine]!.away && seats[mine]!.tab !== tab) continue
        const other = mine && seats[facing(mine)]
        if (mine && other && !(other.away && other.away < Date.now() - GONE)) await within(remove(ref(line.live, `${base}/seats/${mine}`)))
        else if (mine) await within(update(ref(line.live), { [base]: null, [`hands/${game}/${code}`]: null }))
      } catch (error) {
        // Other people have that room by now.
        if (!denied(error)) throw error
      }
      stood(code)
    }
  } finally {
    hangUp(line)
  }
}

export async function joinRoom(game: GameId, code: string, name: string, anew = false): Promise<Room> {
  const line = await call(anew)
  const fail = (trouble: Trouble) => {
    hangUp(line)
    return new RoomError(trouble)
  }
  const at = ref(line.live, `rooms/${game}/${code}`)
  try {
    const found = (await within(get(at))).val() as { made: number; seats?: People } | null
    const offset = await within(new Promise<number>((resolve) => onValue(ref(line.live, '.info/serverTimeOffset'), (snapshot) => resolve((snapshot.val() as number | null) ?? 0), { onlyOnce: true })))
    if (!found || found.made < Date.now() + offset - OLD) throw fail('none')
    const { seats = {} } = found
    const mine = (['a', 'b'] as const).find((seat) => seats[seat]?.uid === line.uid)
    if (mine) {
      // This browser is already playing in another tab, so this one is for the other person.
      if (seats[mine]!.tab !== tab && !seats[mine]!.away && !anew) return await joinRoom(game, code, name, true)
      await within(update(ref(line.live, `rooms/${game}/${code}/seats/${mine}`), { tab, name, away: 0 }))
      return await sit(line, game, code, mine)
    }
    for (const seat of ['a', 'b'] as const) {
      const there = seats[seat]
      if (there && !(there.away && there.away < Date.now() + offset - GONE)) continue
      try {
        await within(set(ref(line.live, `rooms/${game}/${code}/seats/${seat}`), seated(line.uid, name)))
        return await sit(line, game, code, seat)
      } catch (error) {
        // Somebody sat down a moment earlier.
        if (!denied(error)) throw error
      }
    }
    throw fail('full')
  } catch (error) {
    if (error instanceof RoomError) {
      if (error.trouble === 'offline') hangUp(line)
      throw error
    }
    throw fail(denied(error) ? 'full' : 'offline')
  }
}

export interface Room {
  game: GameId
  code: string
  /** Names this room apart from an older one with the same code. */
  id: string
  me: Seat
  line: Line
  state: () => State
  watch: (told: () => void) => () => void
  /** The time both players agree on, in milliseconds. */
  now: () => number
  /** Says who should have the first role in the next match. */
  choose: (first: Seat) => void
  /** Says how the next match should be played. */
  playAs: (mode: string) => void
  ready: (on: boolean) => void
  /** Moves on to the next step, once. Whoever is second changes nothing. */
  next: (step: number) => void
  /** Takes a secret turn. Nobody can read it until both have taken theirs. */
  play: (what: string) => void
  hands: (match: number, step: number) => Promise<Record<Seat, string>>
  /** Takes a turn that the other one sees at once. With a key it can only be taken once, by whoever is first. */
  move: (what: string, key?: string) => void
  watchMoves: (match: number, told: (moves: Move[]) => void) => () => void
  /** Says something that's out of date a moment later, like where somebody is. */
  say: (what: string) => void
  hear: (told: (what: string) => void) => () => void
  finish: (won: Seat | 'draw', how: string) => void
  leave: () => Promise<void>
}

/** The number of the next match, who has the first role in it, and how it's played. The roles change hands every time unless somebody says otherwise. */
export function upNext({ round, first, mode }: State): { match: number; first: Seat; mode: string } {
  const match = (round?.match ?? 0) + 1
  /** What was last said, if it was about this match and not an older one. */
  const said = (what: string | null) => (what && String(parseInt(what, 10)) === String(match) ? what.slice(String(match).length) : '')
  return { match, first: (said(first) as Seat) || (round ? facing(round.first) : 'a'), mode: said(mode) || (round?.mode ?? '') }
}

/** Whether somebody is ready for exactly what comes next, and not for something that has been changed since. */
export function agrees(person: Person | undefined, state: State) {
  const { match, first, mode } = upNext(state)
  return person?.ready === match && person.pick === first && (person.mode ?? '') === mode
}

/** Whether a match is going on between the two people who are here. Somebody new has to say they're ready first. */
export const playing = ({ round, over, people: { a, b } }: State) => Boolean(round && a && b && !over[round.match] && a.ready >= round.match && b.ready >= round.match)

async function sit(line: Line, game: GameId, code: string, me: Seat): Promise<Room> {
  const base = `rooms/${game}/${code}`
  const at = (path: string) => ref(line.live, `${base}/${path}`)
  const mine = at(`seats/${me}`)
  let now: State = { people: {}, first: null, mode: null, round: null, over: {}, online: true, lost: false }
  let offset = 0
  let left = false
  let starting = 0
  let made = 0
  const listeners = new Set<() => void>()
  const stops: Array<() => void> = []
  const quietly = (work: Promise<unknown>) => void work.catch(() => {})

  const settle = (change: Partial<State>) => {
    if (left) return
    now = { ...now, ...change }
    listeners.forEach((told) => told())
    begin()
  }

  /** Starts the match when both have agreed to it. Both try, and the first one does it. */
  function begin() {
    const { a, b } = now.people
    const { match, first, mode } = upNext(now)
    if (!a || !b || a.away || b.away || !agrees(a, now) || !agrees(b, now) || starting === match) return
    starting = match
    const seed = Math.floor(Math.random() * 2147483647)
    runTransaction(at('round'), (old: Round | null) => ((old?.match ?? 0) === match - 1 ? { match, step: 1, seed, first, ...(mode && { mode }), at: serverTimestamp() } : undefined), { applyLocally: false })
      .then(() => match > 1 && quietly(remove(at(`moves/${match - 1}`))))
      .catch(() => (starting = 0))
  }

  const ready = new Promise<void>((resolve, reject) => {
    const waiting = new Set(['made', 'seats', 'first', 'mode', 'round', 'over', 'offset'])
    const got = (part: string) => {
      waiting.delete(part)
      if (!waiting.size) resolve()
    }
    const listen = <T>(path: string, part: string, told: (value: T | null) => void) =>
      stops.push(
        onValue(
          path.startsWith('.') ? ref(line.live, path) : at(path),
          (snapshot) => {
            told(snapshot.val() as T | null)
            got(part)
          },
          (error) => (waiting.size ? reject(error) : settle({ lost: true })),
        ),
      )
    listen<number>('.info/serverTimeOffset', 'offset', (value) => (offset = value ?? 0))
    listen<number>('made', 'made', (value) => (made = value ?? made))
    listen<People>('seats', 'seats', (value) => {
      const people = value ?? {}
      const seat = people[me]
      const lost = !seat || seat.uid !== line.uid || seat.tab !== tab
      settle({ people, lost })
      // Another tab closing, or a short break in the connection, can mark somebody away who isn't.
      if (!lost && seat.away && now.online) quietly(set(at(`seats/${me}/away`), 0))
    })
    listen<string>('first', 'first', (first) => settle({ first }))
    listen<string>('mode', 'mode', (mode) => settle({ mode }))
    listen<Round>('round', 'round', (round) => {
      // A slow start makes the clock run late. It can't be earlier than something that has already happened.
      if (round) offset = Math.max(offset, round.at - Date.now())
      settle({ round })
    })
    listen<Record<string, Over>>('over', 'over', (over) => settle({ over: Object.fromEntries(Object.entries(over ?? {}).filter(([, one]) => one)) }))
    let before = true
    stops.push(
      onValue(ref(line.live, '.info/connected'), (snapshot) => {
        const online = snapshot.val() === true
        if (online && !left) {
          onDisconnect(at(`seats/${me}/away`))
            .set(serverTimestamp())
            // Back again. Whoever was marked away is here.
            .then(() => (left || before || now.lost ? undefined : set(at(`seats/${me}/away`), 0)))
            .catch(() => {})
        }
        before = online
        settle({ online })
      }),
    )
  })

  const letGo = () => {
    left = true
    stops.forEach((stop) => stop())
    listeners.clear()
  }
  try {
    await within(ready)
  } catch (error) {
    letGo()
    throw error
  }
  sat(code)
  /** Writes something down, unless the room has been left: it would wait for the next connection and be refused then. */
  const write = (work: () => Promise<unknown>) => {
    if (!left && !now.lost) quietly(work())
  }

  return {
    game,
    code,
    id: `${code}-${made}`,
    me,
    line,
    state: () => now,
    watch(told) {
      listeners.add(told)
      return () => void listeners.delete(told)
    },
    now: () => Date.now() + offset,
    choose: (first) => write(() => set(at('first'), `${upNext(now).match}${first}`)),
    playAs: (mode) => write(() => set(at('mode'), `${upNext(now).match}${mode}`)),
    ready(on) {
      const { match, first, mode } = upNext(now)
      write(() => update(mine, { ready: on ? match : match - 1, pick: first, ...(mode && { mode }) }))
    },
    next(step) {
      const { round } = now
      if (!round || round.step !== step - 1) return
      const { match } = round
      write(() => runTransaction(at('round'), (old: Round | null) => (old && old.match === match && old.step === step - 1 ? { ...old, step, at: serverTimestamp() } : undefined), { applyLocally: false }))
    },
    play(what) {
      const { match, step } = now.round!
      write(() => update(ref(line.live), { [`hands/${game}/${code}/${match}/${step}/${me}`]: what, [`${base}/seats/${me}/played`]: match * 100 + step }))
    },
    hands: async (match, step) => (await get(ref(line.live, `hands/${game}/${code}/${match}/${step}`))).val() as Record<Seat, string>,
    move(what, key) {
      const list = `moves/${now.round!.match}`
      const taken = { by: me, what, at: serverTimestamp() }
      write(() => (key ? runTransaction(at(`${list}/${key}`), (old: Move | null) => (old ? undefined : taken), { applyLocally: false }) : set(push(at(list)), taken)))
    },
    watchMoves: (match, told) =>
      onValue(
        at(`moves/${match}`),
        (snapshot) => {
          const moves: Move[] = []
          snapshot.forEach((one) => void moves.push({ ...(one.val() as Move), key: one.key! }))
          told(moves)
        },
        () => {},
      ),
    // Where somebody was while the connection was gone is of no use to anybody.
    say: (what) => now.online && write(() => set(at(`live/${me}`), what)),
    hear: (told) =>
      onValue(
        at(`live/${facing(me)}`),
        (snapshot) => {
          const what = snapshot.val() as string | null
          if (what) told(what)
        },
        () => {},
      ),
    finish(won, how) {
      const { round, over, people } = now
      if (!round || over[round.match] || !people.a || !people.b) return
      const end: Over = { won, how, a: people.a.uid, b: people.b.uid }
      // Both may say so at once, and the first one counts.
      write(() => runTransaction(at(`over/${round.match}`), (old: Over | null) => (old ? undefined : end), { applyLocally: false }))
    },
    async leave() {
      const other = now.people[facing(me)]
      const { lost } = now
      letGo()
      if (!lost) {
        try {
          await within(
            (async () => {
              await onDisconnect(at(`seats/${me}/away`)).cancel()
              // The last one out turns off the light.
              if (!other || other.away) await update(ref(line.live), { [base]: null, [`hands/${game}/${code}`]: null })
              else await remove(mine)
            })(),
            4000,
          )
          stood(code)
        } catch {
          // Without a connection there's nothing to tidy up, and the room is free again in a while.
        }
      }
      hangUp(line)
    },
  }
}
