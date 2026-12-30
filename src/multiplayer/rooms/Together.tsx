import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Bar } from '../../kit/Bar.tsx'
import { PartOf } from '../../kit/Help.tsx'
import { Icon } from '../../kit/Icon.tsx'
import { recall, remember } from '../../kit/memory.ts'
import { copy, share } from '../../kit/share.ts'
import { Sheet } from '../../kit/Sheet.tsx'
import { beginsAt, played, type Versus } from './game.ts'
import { forget, keep, recent, type Kept } from './record.ts'
import { agrees, clearRooms, facing, joinRoom, LONG, makeRoom, playing, RoomError, tidy, upNext, type Room, type Seat, type State, type Trouble } from './room.ts'
import { useNow } from './useNow.ts'

const troubles: Record<Trouble, string> = {
  none: 'There’s no room with that code. Check it with your friend.',
  full: 'That room already has two people in it.',
  offline: 'Can’t connect. Check your internet and try again.',
  ours: 'Rooms aren’t opening right now. That’s our fault, not yours. Try again in a few minutes.',
}

const linked = () => tidy(location.hash)
const cleanName = (text: string) => text.replace(/\s+/g, ' ').trimStart().slice(0, 20)
const clearAddress = () => history.replaceState(null, '', location.pathname + location.search)

/** The front page: your name, a new room, or a friend's code. */
function Door({ game, notice, onEnter }: { game: Versus; notice: string; onEnter: (room: Room) => void }) {
  const [name, setName] = useState(() => cleanName(recall('player', '')))
  const [code, setCode] = useState(() => (linked().length === LONG ? linked() : ''))
  // A link from a friend, or the same room after the page was reloaded, opens by itself.
  const [known] = useState(() => (!notice && linked().length === LONG ? cleanName(recall('player', '')).trim() : ''))
  const [busy, setBusy] = useState<'make' | 'join' | null>(known ? 'join' : null)
  const [wrong, setWrong] = useState<{ about: 'name' | 'code' | 'room'; text: string } | null>(notice ? { about: 'room', text: notice } : null)
  const [past, setPast] = useState<Kept[]>([])
  // Whether there's anything about this person to clear.
  const [stored, setStored] = useState(() => recall('played', false) || recall('player', '') !== '')
  const [clearing, setClearing] = useState<'no' | 'asking' | 'busy' | 'failed' | 'done'>('no')
  const nameBox = useRef<HTMLInputElement>(null)
  const codeBox = useRef<HTMLInputElement>(null)
  // Came by a link, so there's only one thing to do here.
  const [invited] = useState(() => linked().length === LONG)

  useEffect(() => {
    let here = true
    // Only somebody who's been here before has anything to look up.
    if (recall('played', false)) recent(game.id).then((all) => here && setPast(all), () => {})
    return () => {
      here = false
    }
  }, [game])

  const enter = useCallback(
    async (how: 'make' | 'join', called: string, to: string) => {
      try {
        onEnter(how === 'make' ? await makeRoom(game.id, called) : await joinRoom(game.id, to, called))
      } catch (error) {
        const trouble = error instanceof RoomError ? error.trouble : 'offline'
        setWrong({ about: how === 'join' && trouble !== 'offline' ? 'code' : 'room', text: troubles[trouble] })
        setBusy(null)
      }
    },
    [game, onEnter],
  )

  const tried = useRef(false)
  useEffect(() => {
    if (tried.current || !known) return
    tried.current = true
    void enter('join', known, linked())
  }, [enter, known])

  function submit(event: FormEvent, how: 'make' | 'join') {
    event.preventDefault()
    if (busy) return
    game.press()
    const called = name.trim()
    if (!called) {
      setWrong({ about: 'name', text: 'Type a name first, so your friend knows it’s you.' })
      nameBox.current?.focus()
      return
    }
    if (how === 'join' && code.length < LONG) {
      setWrong({ about: 'code', text: `A code has ${LONG} letters and numbers.` })
      codeBox.current?.focus()
      return
    }
    remember('player', called)
    setBusy(how)
    setWrong(null)
    void enter(how, called, code)
  }

  async function clear() {
    game.press()
    setClearing('busy')
    try {
      await clearRooms(game.id)
      await forget(game.id)
      remember('played', false)
      remember('player', '')
      setPast([])
      setName('')
      setStored(false)
      setClearing('done')
    } catch {
      setClearing('failed')
    }
  }

  const count = (result: Kept['result']) => past.filter((one) => one.result === result).length
  const problem = (about: 'name' | 'code' | 'room') =>
    wrong?.about === about && (
      <p className="problem" id={`problem-${about}`} role="alert">
        {wrong.text}
      </p>
    )

  return (
    <div className="door">
      <h2>{game.title}</h2>
      <p className="says">{game.says}</p>
      <form className="who" onSubmit={(event) => submit(event, invited ? 'join' : 'make')}>
        <label htmlFor="name">Your name</label>
        <input ref={nameBox} id="name" value={name} onChange={(event) => setName(cleanName(event.target.value))} autoComplete="nickname" enterKeyHint="go" spellCheck={false} aria-invalid={wrong?.about === 'name'} aria-describedby={wrong?.about === 'name' ? 'problem-name' : undefined} />
        {problem('name')}
        {!invited && (
          <button type="submit" className="key" disabled={busy !== null}>
            {busy === 'make' ? 'Making a room…' : 'Make a room'}
          </button>
        )}
      </form>
      <form className="enter" onSubmit={(event) => submit(event, 'join')}>
        <label htmlFor="code">{invited ? 'Your friend’s code' : 'Or type a friend’s code'}</label>
        <div className="together">
          <input
            ref={codeBox}
            id="code"
            className="code-box"
            value={code}
            onChange={(event) => setCode(tidy(event.target.value))}
            autoComplete="off"
            autoCapitalize="characters"
            enterKeyHint="go"
            spellCheck={false}
            aria-invalid={wrong?.about === 'code'}
            aria-describedby={wrong?.about === 'code' ? 'problem-code' : undefined}
          />
          <button type="submit" className={invited ? 'key' : 'key plain-key'} disabled={busy !== null}>
            {busy === 'join' ? 'Joining…' : 'Join'}
          </button>
        </div>
        {problem('code')}
      </form>
      {problem('room')}
      {invited && !busy && (
        <button type="button" className="quiet-key" onClick={(event) => submit(event, 'make')}>
          Make a room of your own instead
        </button>
      )}
      {past.length > 0 && (
        <section className="past">
          <h3>
            {game.coop?.past ?? 'Your games'}
            {!game.coop && <span>{[`${count('won')} won`, `${count('lost')} lost`, count('drew') ? `${count('drew')} drawn` : ''].filter(Boolean).join(', ')}</span>}
          </h3>
          <ol>
            {past.slice(0, 5).map((kept) => ({ ...kept, line: game.coop?.line(kept) })).map(({ id, against, result, note, at, line }) => (
              <li key={id}>
                <b>{line ?? (result === 'won' ? `You beat ${against}` : result === 'lost' ? `${against} beat you` : `You drew with ${against}`)}</b>
                <span>{[note, new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })].filter(Boolean).join(', ')}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {stored && (
        <button type="button" className="quiet-key" disabled={busy !== null} onClick={() => (game.press(), setClearing('asking'))}>
          Clear my data
        </button>
      )}
      <p className="note" role="status">
        {clearing === 'done' && 'Your name and your past games are deleted.'}
      </p>
      <Sheet open={clearing === 'asking' || clearing === 'busy' || clearing === 'failed'} title="Clear your data?" onClose={() => setClearing((now) => (now === 'busy' || now === 'done' ? now : 'no'))}>
        <p>This deletes your name, your past games and any rooms you left open. Your friends keep their own. It can’t be undone.</p>
        {clearing === 'failed' && (
          <p className="problem" role="alert">
            That didn’t work. Check your internet and try again.
          </p>
        )}
        <div className="choices">
          <button type="button" className="key" disabled={clearing === 'busy'} onClick={clear}>
            {clearing === 'busy' ? 'Clearing…' : 'Clear my data'}
          </button>
          <button type="button" className="key plain-key" disabled={clearing === 'busy'} onClick={() => (game.press(), setClearing('no'))}>
            Keep it
          </button>
        </div>
      </Sheet>
    </div>
  )
}

/** Matches won by the two people who are here now. */
function tally({ over, people: { a, b } }: State) {
  const all = Object.values(over).filter((one) => one.a === a?.uid && one.b === b?.uid)
  return { a: all.filter(({ won }) => won === 'a').length, b: all.filter(({ won }) => won === 'b').length }
}

/** Before a match and between matches: who's here, who does what, and who's ready. */
function Lobby({ game, room, state }: { game: Versus; room: Room; state: State }) {
  const { me, code } = room
  const { people, round, over } = state
  const [note, setNote] = useState('')
  const [pointer] = useState(() => matchMedia('(pointer: fine)').matches)
  const mine = people[me]
  const other = people[facing(me)]
  // Somebody was here and has gone again.
  const [met, setMet] = useState(Boolean(other))
  if (other && !met) setMet(true)
  const { first, mode } = upNext(state)
  const { id: kind, says, roles } = played(game, mode)
  const last = round && over[round.match]
  const wins = tally(state)
  const set = (seat: Seat) => agrees(people[seat], state)
  const address = `${location.origin}${location.pathname}#${code}`

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(''), 2400)
    return () => clearTimeout(timer)
  }, [note])

  async function invite() {
    game.press()
    const done = await share(`Play ${game.name} with me. The code is ${code}.`, address)
    if (done === 'copied') setNote('Link copied')
  }
  async function copyCode() {
    game.press()
    if (await copy(code)) setNote('Code copied')
  }

  if (!other)
    return (
      <div className="lobby alone">
        <h2>{round || met ? 'You’re on your own' : 'Your room is ready'}</h2>
        <p className="says">Send your friend the link, or tell them the code.</p>
        <button type="button" className="code" onClick={copyCode} aria-label={`The code is ${[...code].join(' ')}. Copy it`}>
          {[...code].map((letter, i) => (
            <span key={i}>{letter}</span>
          ))}
        </button>
        <div className="choices">
          <button type="button" className="key" onClick={invite}>
            <Icon name="share" />
            Send the link
          </button>
        </div>
        <p className="note" role="status">
          {note || 'You’ll both see it here when they come in.'}
        </p>
      </div>
    )

  const ended = last && round && last[me] === mine?.uid ? game.ending(last, round, me, other.name) : null
  const both = (['a', 'b'] as const).map((seat) => ({ seat, person: people[seat]!, role: seat === first ? 0 : 1 }))
  if (me === 'b') both.reverse()

  return (
    <div className={ended ? 'lobby ended' : 'lobby'}>
      <div className="words" aria-live="polite">
        <h2>{ended ? ended.title : `${other.name} is here`}</h2>
        <p className="says">{ended ? ended.text : game.says}</p>
      </div>
      {game.modes && (
        <div className="modes" role="group" aria-label="What to play next">
          {game.modes.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={id === kind} onClick={() => (game.press(), id !== kind && room.playAs(id))}>
              {name}
            </button>
          ))}
          {/* After a match they know what they've just played. */}
          <p aria-live="polite">{(!ended || kind !== played(game, round?.mode).id) && says}</p>
        </div>
      )}
      <ul className="people">
        {both.map(({ seat, person, role }) => (
          <li key={seat} className={set(seat) ? 'set' : undefined}>
            <b className="who-is">{seat === me ? 'You' : person.name}</b>
            {!game.coop && (
              <span className="wins" aria-label={`${wins[seat]} won`}>
                {wins[seat]}
              </span>
            )}
            {roles && (
              <span className="role">
                <b>{ended ? `Next: ${roles[role].name.toLowerCase()}` : roles[role].name}</b>
                {roles[role].says}
              </span>
            )}
            <span className="is-set">{person.away ? 'Not connected' : set(seat) ? 'Ready' : 'Not ready yet'}</span>
          </li>
        ))}
      </ul>
      <div className="choices">
        <button type="button" className="key" disabled={set(me)} autoFocus={pointer} onClick={() => (game.press(), room.ready(true))}>
          {set(me) ? `Waiting for ${other.name}` : last ? (game.coop?.again(last.won !== 'draw') ?? 'Play again') : 'I’m ready'}
        </button>
        {roles &&
          (set(me) ? (
            <button type="button" className="key plain-key" onClick={() => (game.press(), room.ready(false))}>
              Wait
            </button>
          ) : (
            <button type="button" className="key plain-key" onClick={() => (game.press(), room.choose(facing(first)))}>
              Swap roles
            </button>
          ))}
      </div>
    </div>
  )
}

/** Counts a match in, and says what you are in it. */
function CountIn({ game, room, state }: { game: Versus; room: Room; state: State }) {
  const now = useNow(room)
  const round = state.round!
  const left = Math.ceil((beginsAt(round) - now) / 1000)
  if (round.step > 1 || left <= 0) return null
  const { says, roles } = played(game, round.mode)
  const role = roles?.[round.first === room.me ? 0 : 1]
  return (
    <div className="count-in" role="status">
      <h2>{role ? role.you : 'Get ready'}</h2>
      <p>{role ? role.says : says}</p>
      <strong key={left} aria-hidden="true">
        {Math.min(3, left)}
      </strong>
    </div>
  )
}

/** Says so when somebody's connection drops in the middle of a match. */
function Trouble({ room, state, other }: { room: Room; state: State; other: string }) {
  const now = useNow(room, 500)
  const away = state.people[facing(room.me)]?.away ?? 0
  if (state.online && !away) return null
  const long = state.online && now - away > 15000
  return (
    <div className="trouble" role="alert">
      <p>{state.online ? `${other} lost the connection.` : 'You’re not connected. Trying again.'}</p>
      {long && (
        <button type="button" onClick={() => room.finish('draw', 'gone')}>
          End the match
        </button>
      )}
    </div>
  )
}

function Inside({ game, room }: { game: Versus; room: Room }) {
  const state = useSyncExternalStore(room.watch, room.state)
  const { round, people, over } = state
  const other = people[facing(room.me)]
  const on = playing(state)
  const last = (round && over[round.match]) ?? null
  // The game stays where it was behind the words, until somebody new sits down.
  const shown = round && other && (on || (last && last[room.me] === people[room.me]?.uid && last[facing(room.me)] === other.uid))

  // The end of a match is written down once, by each player for themselves.
  const kept = useRef(0)
  const [began, setBegan] = useState(0)
  if (on && round && began !== round.match) setBegan(round.match)
  useEffect(() => {
    if (!last || !round || !other || began !== round.match || kept.current === round.match || last.how === 'gone') return
    kept.current = round.match
    remember('played', true)
    const result = game.coop ? (last.won === 'draw' ? 'lost' : 'won') : last.won === 'draw' ? 'drew' : last.won === room.me ? 'won' : 'lost'
    keep(game.id, people[room.me]!.name, { id: `${room.id}-${round.match}`, against: other.name, result, note: game.ending(last, round, room.me, other.name).title.slice(0, 60) }).catch(() => {})
  }, [last, round, other, began, game, room, people])

  return (
    <>
      {!shown && game.backdrop}
      {shown && <game.Play key={round.match} room={room} state={state} round={round} over={last} other={other.name} />}
      {on && <CountIn game={game} room={room} state={state} />}
      {on && <Trouble room={room} state={state} other={other!.name} />}
      {!on && <Lobby game={game} room={room} state={state} />}
    </>
  )
}

export default function Together({ game }: { game: Versus }) {
  const [room, setRoom] = useState<Room | null>(null)
  const [notice, setNotice] = useState('')
  const [asking, setAsking] = useState(false)
  const [about, setAbout] = useState(false)

  useEffect(() => game.start(), [game])

  const enter = useCallback((next: Room) => {
    history.replaceState(null, '', `#${next.code}`)
    setNotice('')
    setRoom(next)
  }, [])

  const out = useCallback(
    (why: string) => {
      setAsking(false)
      setNotice(why)
      setRoom(null)
      clearAddress()
      void room?.leave()
    },
    [room],
  )

  useEffect(() => {
    if (!room) return
    // The place in the room can go to somebody else after a long time away.
    const look = () => room.state().lost && out('You’re not in that room any more. It was closed, or it’s open in another tab.')
    look()
    return room.watch(look)
  }, [room, out])

  // Another code in the address bar means another room.
  useEffect(() => {
    const jump = () => {
      if (linked().length === LONG && linked() !== room?.code) location.reload()
    }
    addEventListener('hashchange', jump)
    return () => removeEventListener('hashchange', jump)
  }, [room])

  return (
    <div className={room ? 'page rooms in-room' : 'page rooms'}>
      {!room && game.backdrop}
      <Bar name={game.name}>
        {room && (
          <button type="button" className="leave" onClick={() => (game.press(), setAsking(true))}>
            Leave
          </button>
        )}
        <button type="button" className="tool" aria-label="Help" title="Help" onClick={() => (game.press(), setAbout(true))}>
          <Icon name="help" />
        </button>
      </Bar>
      <main className="room">{room ? <Inside key={room.id} game={game} room={room} /> : <Door key={notice} game={game} notice={notice} onEnter={enter} />}</main>
      <Sheet open={about} title="How to play" onClose={() => setAbout(false)}>
        {game.how}
        <PartOf />
      </Sheet>
      <Sheet open={asking} title="Leave this room?" onClose={() => setAsking(false)}>
        <p>Your friend stays, and you can come back with the same code.</p>
        <div className="choices">
          <button type="button" className="key" onClick={() => (game.press(), out(''))}>
            Leave
          </button>
          <button type="button" className="key plain-key" onClick={() => (game.press(), setAsking(false))}>
            Stay
          </button>
        </div>
      </Sheet>
    </div>
  )
}
