import { catching, gather, has, learning, members, size, spreading, type Group, type Moment } from '../group.ts'
import { facing, type Move, type Seat } from './rooms/room.ts'

/** How many people a rumour can reach in one turn, when somebody is choosing. */
export const MOST = 2

/** What the page shows, one after another: every turn, and what came of it. */
export interface Frame {
  half: 0 | 1
  /** Who's telling the truth. The other one spreads the rumour. */
  truth: Seat
  now: Moment
  to: 'truth' | 'gossip' | 'rest' | 'over'
  /** Who has just been told the truth, and who has just heard the rumour. */
  told: number[]
  fell: number[]
  /** How many people each player's rumour has reached. */
  reached: Record<Seat, number>
  /** How many moves have been made by now. */
  moves: number
}

const setOf = (people: readonly number[]) => people.reduce((set, person) => set | (1 << person), 0)
const awake = (group: Group, { heard, told }: Moment) => members(((1 << group.people) - 1) & ~(heard | told))

/** Whom it's sensible to pick, for somebody who has run out of time. */
export function advise(group: Group, now: Moment, to: 'truth' | 'gossip'): number[] {
  const { heard, told, turn } = now
  if (to === 'gossip') {
    const worth = (person: number) => size(group.friends[person] & ~(heard | told))
    return members(catching(group, heard, told, turn))
      .sort((a, b) => worth(b) - worth(a))
      .slice(0, MOST)
  }
  // Tells whoever keeps the rumour smallest, three turns from now.
  const spread = (person: number) => {
    const knows = told | learning(group, heard, told, turn, person)
    let far = heard
    for (let i = 0; i < 3; i++) far |= catching(group, far, knows, turn + i)
    return size(far) * 10 - size(knows)
  }
  return awake(group, now)
    .sort((a, b) => spread(a) - spread(b))
    .slice(0, 1)
}

function first(group: Group, half: 0 | 1, truth: Seat, reached: Record<Seat, number>, moves: number): Frame {
  return { half, truth, now: { heard: group.starters, told: 0, turn: 0 }, to: 'truth', told: [], fell: [], reached, moves }
}

/** Plays every move again from the start. Anything that isn't allowed is passed over, on both screens alike. */
export function replay(group: Group, begins: Seat, moves: readonly Pick<Move, 'by' | 'what'>[]): Frame[] {
  const frames = [first(group, 0, begins, { a: 0, b: 0 }, 0)]
  const last = () => frames[frames.length - 1]

  const fall = (people: number[], count: number) => {
    const { now, truth, reached, half } = last()
    const next: Moment = { heard: now.heard | setOf(people), told: now.told, turn: now.turn + 1 }
    const on = spreading(group, next.heard, next.told)
    const gossip = facing(truth)
    frames.push({ ...last(), now: next, to: on ? 'truth' : half ? 'over' : 'rest', told: [], fell: people, moves: count, reached: { ...reached, [gossip]: size(next.heard) } })
  }

  moves.forEach(({ by, what }, i) => {
    if (last().to === 'rest') frames.push(first(group, 1, facing(last().truth), last().reached, last().moves))
    const { now, to, truth, reached, half } = last()
    const picked = what.split(' ').map(Number)
    if (to === 'over' || by !== (to === 'truth' ? truth : facing(truth))) return
    if (to === 'gossip') {
      const open = catching(group, now.heard, now.told, now.turn)
      if (picked.length === MOST && size(setOf(picked)) === MOST && picked.every((person) => has(open, person))) fall(picked, i + 1)
      return
    }
    const [person] = picked
    if (picked.length !== 1 || !awake(group, now).includes(person)) return
    const news = learning(group, now.heard, now.told, now.turn, person)
    const next = { ...now, told: now.told | news }
    const on = spreading(group, next.heard, next.told)
    const gossip = facing(truth)
    frames.push({ ...last(), now: next, to: on ? 'gossip' : half ? 'over' : 'rest', told: [person, ...members(news & ~(1 << person))], fell: [], moves: i + 1, reached: { ...reached, [gossip]: size(next.heard) } })
    // With nothing to choose between, the rumour moves on by itself.
    const open = members(catching(group, next.heard, next.told, next.turn))
    if (on && open.length <= MOST) fall(open, i + 1)
  })
  // The second half opens by itself as well.
  if (last().to === 'rest') frames.push(first(group, 1, facing(last().truth), last().reached, last().moves))
  return frames
}

/** Plays a group through by itself, to see whether it's worth playing. */
function trial(group: Group) {
  const moves: Array<Pick<Move, 'by' | 'what'>> = []
  let choices = 0
  for (;;) {
    const frames = replay(group, 'a', moves)
    const { half, to, now, truth } = frames[frames.length - 1]
    if (half || to === 'over' || to === 'rest') return { choices, reach: frames[frames.length - 1].reached.b / group.people }
    if (to === 'gossip') choices++
    moves.push({ by: to === 'truth' ? truth : facing(truth), what: advise(group, now, to).join(' ') })
  }
}

/** The friends two people play with. Of a few groups, the first where there's something to decide. */
export function friendsFor(seed: number): { group: Group; seed: number } {
  let best = { group: gather({ seed, ...RECIPE }), seed }
  let most = -1
  for (let i = 0; i < 24; i++) {
    const one = (seed + i * 7919) % 2147483647
    const group = gather({ seed: one, ...RECIPE })
    const { choices, reach } = trial(group)
    if (choices > most && reach < 0.75) [best, most] = [{ group, seed: one }, choices]
    if (choices >= 4 && reach >= 0.4 && reach < 0.75) break
  }
  return best
}

const RECIPE = { people: 18, starters: 2, doubters: 2, close: 1.95, helpers: 1 }
