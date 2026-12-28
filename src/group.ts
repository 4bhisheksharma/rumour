import { between, pick, seeded, shuffle, type Random } from './kit/maths.ts'

/** A group of friends, and who talks to whom. People are numbered, and sets of people are bits of a number. */
export interface Group {
  people: number
  /** Where each person stands, from 0 to 1 both ways. */
  spots: Array<[number, number]>
  links: Array<[number, number]>
  /** For each person, the set of their friends. */
  friends: number[]
  /** Who starts the rumour. */
  starters: number
  /** People who only believe it once two friends have said it. */
  doubters: number
  /** People with a megaphone: tell them the truth, and they tell all their friends. */
  helpers: number
  /** For each person, how many turns they sleep. Until then nobody can tell them anything. */
  asleep: number[]
}

export interface Recipe {
  seed: number
  people: number
  starters: number
  doubters: number
  /** Friendships for each person, on average. More of them make a rumour harder to stop. */
  close: number
  helpers?: number
  sleepers?: number
}

/** Whether somebody is in a set of people. */
export const has = (set: number, person: number) => ((set >>> person) & 1) === 1

export const members = (set: number) => {
  const list: number[] = []
  for (let i = 0; i < 32; i++) if (has(set, i)) list.push(i)
  return list
}

export function size(set: number) {
  let n = set - ((set >>> 1) & 0x55555555)
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333)
  return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}

const WIDE = 1.45

/** Scatters people so that nobody is crowded. */
function scatter(random: Random, people: number) {
  const spots: Array<[number, number]> = []
  while (spots.length < people) {
    let best: [number, number] = [0, 0]
    let most = -1
    for (let i = 0; i < 14; i++) {
      const spot: [number, number] = [between(random, 0, WIDE), random()]
      const room = Math.min(9, ...spots.map(([x, y]) => Math.hypot(x - spot[0], y - spot[1])))
      if (room > most) [best, most] = [spot, room]
    }
    spots.push(best)
  }
  const apart = Math.sqrt((WIDE * 1.1) / people)
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < people; i++)
      for (let j = i + 1; j < people; j++) {
        const [dx, dy] = [spots[j][0] - spots[i][0], spots[j][1] - spots[i][1]]
        const far = Math.hypot(dx, dy) || 0.001
        if (far >= apart) continue
        const push = ((apart - far) / far) * 0.25
        for (const [who, sign] of [
          [i, -1],
          [j, 1],
        ]) {
          spots[who][0] = Math.min(WIDE, Math.max(0, spots[who][0] + dx * push * sign))
          spots[who][1] = Math.min(1, Math.max(0, spots[who][1] + dy * push * sign))
        }
      }
  }
  return spots
}

function connected(people: number, links: Array<[number, number]>) {
  const seen = new Set([0])
  for (let changed = true; changed; ) {
    changed = false
    for (const [a, b] of links)
      if (seen.has(a) !== seen.has(b)) {
        seen.add(a).add(b)
        changed = true
      }
  }
  return seen.size === people
}

/** Builds a group. The same recipe always gives the same people in the same places. */
export function gather({ seed, people, starters, doubters, close, helpers = 0, sleepers = 0 }: Recipe): Group {
  const random = seeded(seed)
  const spots = scatter(random, people)
  // Two people are friends when nobody stands between them, so lines never cross or run under a face.
  let links: Array<[number, number]> = []
  for (let i = 0; i < people; i++)
    for (let j = i + 1; j < people; j++) {
      const [x, y] = [(spots[i][0] + spots[j][0]) / 2, (spots[i][1] + spots[j][1]) / 2]
      const reach = Math.hypot(spots[i][0] - x, spots[i][1] - y)
      if (spots.every(([a, b], k) => k === i || k === j || Math.hypot(a - x, b - y) > reach * 1.02)) links.push([i, j])
    }
  const degree = (person: number) => links.filter((link) => link.includes(person)).length
  const enough = Math.round(people * close)
  for (const link of shuffle(random, links)) {
    if (links.length <= enough) break
    const rest = links.filter((other) => other !== link)
    if (degree(link[0]) > 2 && degree(link[1]) > 2 && connected(people, rest)) links = rest
  }

  const friends = Array.from({ length: people }, (_, i) => links.reduce((set, [a, b]) => (a === i ? set | (1 << b) : b === i ? set | (1 << a) : set), 0))
  const everyone = Array.from({ length: people }, (_, i) => i)
  const first = pick(random, everyone.filter((person) => degree(person) >= 2))
  const chosen = [first]
  while (chosen.length < starters) {
    const away = (person: number) => Math.min(...chosen.map((other) => Math.hypot(spots[person][0] - spots[other][0], spots[person][1] - spots[other][1])))
    const far = everyone.filter((person) => !chosen.includes(person) && degree(person) >= 2).sort((a, b) => away(b) - away(a))
    chosen.push(pick(random, far.slice(0, Math.max(1, Math.floor(far.length / 3)))))
  }
  const quiet = shuffle(random, everyone.filter((person) => !chosen.includes(person) && degree(person) >= 3)).slice(0, doubters)
  const others = shuffle(random, everyone.filter((person) => !chosen.includes(person) && !quiet.includes(person) && degree(person) >= 2))
  const loud = others.filter((person) => degree(person) >= 3 && chosen.every((one) => !((friends[one] >>> person) & 1))).slice(0, helpers)
  const sleepy = others.filter((person) => !loud.includes(person)).slice(0, sleepers)

  // Stretch the crowd to the edges.
  const xs = spots.map(([x]) => x)
  const ys = spots.map(([, y]) => y)
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return {
    people,
    spots: spots.map(([x, y]) => [(x - left) / (right - left), (y - top) / (bottom - top)]),
    links,
    friends,
    starters: chosen.reduce((set, person) => set | (1 << person), 0),
    doubters: quiet.reduce((set, person) => set | (1 << person), 0),
    helpers: loud.reduce((set, person) => set | (1 << person), 0),
    asleep: everyone.map((person) => (sleepy.includes(person) ? 2 + Math.floor(random() * 3) : 0)),
  }
}

/** Later than anybody sleeps. */
const LATE = 99

/** Everyone who's asleep in a turn. */
export function sleeping({ people, asleep }: Group, turn: number) {
  let set = 0
  for (let i = 0; i < people; i++) if (asleep[i] > turn) set |= 1 << i
  return set
}

/** Everyone who hears and believes the rumour at the end of a turn. */
export function catching(group: Group, heard: number, told: number, turn: number) {
  const { people, friends, doubters } = group
  const out = heard | told | sleeping(group, turn)
  let next = 0
  for (let i = 0; i < people; i++) {
    if (has(out, i)) continue
    const said = size(friends[i] & heard)
    if (said >= (has(doubters, i) ? 2 : 1)) next |= 1 << i
  }
  return next
}

/** Can anybody still hear it, now or once they're awake? */
export const spreading = (group: Group, heard: number, told: number) => catching(group, heard, told, LATE) > 0

/** Everyone who learns the truth when you tell one person: them, and if they've got a megaphone, their friends too. */
export function learning(group: Group, heard: number, told: number, turn: number, person: number) {
  const { friends, helpers } = group
  const out = heard | told | sleeping(group, turn)
  let news = 1 << person
  let loud = news & helpers
  while (loud) {
    const who = members(loud)[0]
    const reached = friends[who] & ~(out | news)
    news |= reached
    loud = (loud & ~(1 << who)) | (reached & helpers)
  }
  return news
}

export interface Moment {
  heard: number
  told: number
  turn: number
}

/** The most people who can be kept out of it, and whom to tell in each turn. Null if it takes too long to be sure. */
export function mostSaved(group: Group, patience = 400000, from: Moment = { heard: group.starters, told: 0, turn: 0 }): { best: number; way: number[] } | null {
  const { people, friends, helpers } = group
  const everyone = (1 << people) - 1
  const seen = new Set<number>()
  const degree = friends.map(size)
  const trail: number[] = []
  let best = -1
  let way: number[] = []
  let left = patience

  const look = (heard: number, told: number, turn: number): boolean => {
    if (--left < 0) return false
    const free = people - size(heard)
    if (!spreading(group, heard, told)) {
      if (free > best) [best, way] = [free, [...trail]]
      return true
    }
    const key = (heard * 4194304 + told) * 16 + Math.min(turn, 15)
    if (seen.has(key)) return true
    seen.add(key)
    const next = catching(group, heard, told, turn)
    const awake = members(everyone & ~(heard | told | sleeping(group, turn)))
    if (!awake.length) return look(heard | next, told, turn + 1)
    const moves = awake.map((person) => {
      const news = has(helpers, person) ? learning(group, heard, told, turn, person) : 1 << person
      return { person, news, kept: size(news & next) }
    })
    // Whoever is about to hear it and isn't told in time is lost.
    const most = Math.max(...moves.map((move) => move.kept))
    if (free - Math.max(0, size(next) - most) <= best) return true
    moves.sort((a, b) => b.kept * 9 + size(b.news) * 2 + degree[b.person] - (a.kept * 9 + size(a.news) * 2 + degree[a.person]))
    for (const { person, news } of moves) {
      const now = told | news
      trail.push(person)
      const sure = look(heard | catching(group, heard, now, turn), now, turn + 1)
      trail.pop()
      if (!sure) return false
    }
    return true
  }
  return look(from.heard, from.told, from.turn) ? { best, way } : null
}
