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
}

export interface Recipe {
  seed: number
  people: number
  starters: number
  doubters: number
  /** Friendships for each person, on average. More of them make a rumour harder to stop. */
  close: number
}

const has = (set: number, person: number) => (set >>> person) & 1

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
export function gather({ seed, people, starters, doubters, close }: Recipe): Group {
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
  }
}

/** Everyone who hears and believes the rumour in the next round. */
export function catching({ people, friends, doubters }: Group, heard: number, told: number) {
  let next = 0
  for (let i = 0; i < people; i++) {
    if (has(heard | told, i)) continue
    const said = size(friends[i] & heard)
    if (said >= (has(doubters, i) ? 2 : 1)) next |= 1 << i
  }
  return next
}

/** The most people who can be kept out of it, or null if it takes too long to be sure. */
export function mostSaved(group: Group, patience = 400000, from = { heard: group.starters, told: 0 }): number | null {
  const { people, friends } = group
  const seen = new Set<number>()
  let best = -1
  let left = patience
  const degree = friends.map(size)

  const look = (heard: number, told: number): boolean => {
    if (--left < 0) return false
    const next = catching(group, heard, told)
    const free = people - size(heard)
    if (!next) {
      best = Math.max(best, free)
      return true
    }
    // One of the people about to hear it can be told in time. The rest can't.
    if (free - size(next) + 1 <= best) return true
    const key = heard * 67108864 + told
    if (seen.has(key)) return true
    seen.add(key)
    const choices = members(((1 << people) - 1) & ~(heard | told)).sort((a, b) => has(next, b) * 9 + degree[b] - (has(next, a) * 9 + degree[a]))
    for (const person of choices) {
      const now = told | (1 << person)
      if (!look(heard | catching(group, heard, now), now)) return false
    }
    return true
  }
  return look(from.heard, from.told) ? best : null
}
