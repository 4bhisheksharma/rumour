import { catching, gather, members, mostSaved, size, type Group, type Recipe } from './group.ts'

export interface Level extends Recipe {
  /** The most people anybody can keep out of it. Worked out by trying every way to play. */
  best: number
}

const levels: readonly Level[] = [
  { seed: 7, people: 6, starters: 1, doubters: 0, close: 1.4, best: 3 },
  { seed: 77, people: 7, starters: 1, doubters: 0, close: 1.4, best: 4 },
  { seed: 64, people: 8, starters: 1, doubters: 0, close: 1.5, best: 5 },
  { seed: 1, people: 9, starters: 1, doubters: 0, close: 1.5, best: 5 },
  { seed: 263, people: 10, starters: 1, doubters: 0, close: 1.5, best: 5 },
  { seed: 2787, people: 10, starters: 1, doubters: 0, close: 1.6, best: 6 },
  { seed: 813, people: 11, starters: 1, doubters: 0, close: 1.6, best: 7 },
  { seed: 4972, people: 12, starters: 1, doubters: 0, close: 1.6, best: 8 },
  { seed: 2549, people: 12, starters: 1, doubters: 0, close: 1.7, best: 8 },
  { seed: 722, people: 13, starters: 1, doubters: 0, close: 1.7, best: 9 },
  { seed: 2912, people: 11, starters: 1, doubters: 2, close: 1.7, best: 5 },
  { seed: 70, people: 13, starters: 1, doubters: 2, close: 1.8, best: 7 },
  { seed: 976, people: 14, starters: 1, doubters: 2, close: 1.8, best: 11 },
  { seed: 3948, people: 15, starters: 1, doubters: 3, close: 1.9, best: 10 },
  { seed: 3311, people: 16, starters: 1, doubters: 2, close: 1.9, best: 11 },
  { seed: 2111, people: 15, starters: 1, doubters: 0, close: 1.8, best: 11 },
  { seed: 647, people: 12, starters: 2, doubters: 0, close: 1.4, best: 6 },
  { seed: 2014, people: 14, starters: 2, doubters: 0, close: 1.5, best: 7 },
  { seed: 1417, people: 15, starters: 2, doubters: 0, close: 1.6, best: 9 },
  { seed: 460, people: 16, starters: 2, doubters: 0, close: 1.6, best: 9 },
  { seed: 2279, people: 16, starters: 2, doubters: 2, close: 1.7, best: 9 },
  { seed: 4469, people: 17, starters: 2, doubters: 2, close: 1.8, best: 11 },
  { seed: 619, people: 18, starters: 1, doubters: 3, close: 1.9, best: 14 },
  { seed: 3814, people: 18, starters: 2, doubters: 3, close: 1.8, best: 12 },
  { seed: 3641, people: 18, starters: 2, doubters: 4, close: 1.9, best: 12 },
  { seed: 3207, people: 19, starters: 2, doubters: 3, close: 1.8, best: 13 },
  { seed: 4088, people: 19, starters: 1, doubters: 3, close: 1.95, best: 14 },
  { seed: 3758, people: 20, starters: 2, doubters: 4, close: 1.9, best: 14 },
  { seed: 4667, people: 20, starters: 2, doubters: 3, close: 1.8, best: 15 },
  { seed: 2296, people: 20, starters: 2, doubters: 4, close: 2, best: 14 },
]

export const LEVELS = levels.length

/** Plays the way most people first try: talk to whoever is about to hear it and has the most friends. */
function obvious(group: Group) {
  let heard = group.starters
  let told = 0
  for (;;) {
    const next = catching(group, heard, told)
    if (!next) return group.people - size(heard)
    told |= 1 << members(next).sort((a, b) => size(group.friends[b]) - size(group.friends[a]))[0]
    heard |= catching(group, heard, told)
  }
}

const made = new Map<number, Level>()

/** Levels are counted from 1. After the last one there are always more, and they're the same for everybody. */
export function levelAt(number: number): Level {
  if (number <= LEVELS) return levels[number - 1]
  const known = made.get(number)
  if (known) return known
  let top: Level | null = null
  let most = -1
  for (let i = 0; i < 90; i++) {
    const recipe: Recipe = { seed: number * 1000 + i, people: 14 + (number % 7), starters: 1 + (number % 2), doubters: (number * 3) % 5, close: 1.7 + (number % 3) * 0.1 }
    const group = gather(recipe)
    const best = mostSaved(group, 20000)
    if (best === null || best / recipe.people > 0.82) continue
    const gain = best - obvious(group)
    if (gain > most) [top, most] = [{ ...recipe, best }, gain]
  }
  const level = top ?? levels[LEVELS - 1]
  made.set(number, level)
  return level
}
