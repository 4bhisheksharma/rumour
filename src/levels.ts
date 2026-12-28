import { catching, gather, learning, members, mostSaved, size, sleeping, spreading, type Group, type Recipe } from './group.ts'

export interface Level extends Recipe {
  /** The most people anybody can keep out of it. Worked out by trying every way to play. */
  best: number
}

export type Place = 'street' | 'school' | 'market' | 'night' | 'festival' | 'valley'

/** Every ten rumours the friends are somewhere else, and there's something new to think about. */
export const places: ReadonlyArray<{ id: Place; name: string }> = [
  { id: 'street', name: 'The street' },
  { id: 'school', name: 'The school' },
  { id: 'market', name: 'The market' },
  { id: 'night', name: 'After dark' },
  { id: 'festival', name: 'The festival' },
  { id: 'valley', name: 'The whole valley' },
]
export const EACH = 10

const levels: readonly Level[] = [
  // The street: just talk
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
  // The school: some want to hear it twice
  { seed: 2912, people: 11, starters: 1, doubters: 2, close: 1.7, best: 5 },
  { seed: 70, people: 13, starters: 1, doubters: 2, close: 1.8, best: 7 },
  { seed: 976, people: 14, starters: 1, doubters: 2, close: 1.8, best: 11 },
  { seed: 3948, people: 15, starters: 1, doubters: 3, close: 1.9, best: 10 },
  { seed: 3311, people: 16, starters: 1, doubters: 2, close: 1.9, best: 11 },
  { seed: 47489, people: 14, starters: 1, doubters: 3, close: 1.8, best: 10 },
  { seed: 722287, people: 15, starters: 1, doubters: 4, close: 1.9, best: 11 },
  { seed: 1427089, people: 16, starters: 1, doubters: 3, close: 1.85, best: 11 },
  { seed: 2123275, people: 17, starters: 1, doubters: 4, close: 1.9, best: 11 },
  { seed: 2831970, people: 18, starters: 1, doubters: 4, close: 1.95, best: 14 },
  // The market: it starts in two places
  { seed: 647, people: 12, starters: 2, doubters: 0, close: 1.4, best: 6 },
  { seed: 2014, people: 14, starters: 2, doubters: 0, close: 1.5, best: 7 },
  { seed: 1417, people: 15, starters: 2, doubters: 0, close: 1.6, best: 9 },
  { seed: 460, people: 16, starters: 2, doubters: 0, close: 1.6, best: 9 },
  { seed: 2279, people: 16, starters: 2, doubters: 2, close: 1.7, best: 9 },
  { seed: 35658, people: 17, starters: 2, doubters: 0, close: 1.7, best: 10 },
  { seed: 4469, people: 17, starters: 2, doubters: 2, close: 1.8, best: 11 },
  { seed: 3814, people: 18, starters: 2, doubters: 3, close: 1.8, best: 12 },
  { seed: 737296, people: 19, starters: 2, doubters: 0, close: 1.75, best: 11 },
  { seed: 2296, people: 20, starters: 2, doubters: 4, close: 2, best: 14 },
  // After dark: some are asleep
  { seed: 40215, people: 10, starters: 1, doubters: 0, close: 1.5, sleepers: 2, best: 6 },
  { seed: 740646, people: 12, starters: 1, doubters: 0, close: 1.6, sleepers: 3, best: 7 },
  { seed: 1453649, people: 13, starters: 1, doubters: 0, close: 1.6, sleepers: 3, best: 10 },
  { seed: 2153287, people: 14, starters: 1, doubters: 2, close: 1.7, sleepers: 3, best: 10 },
  { seed: 2842086, people: 15, starters: 2, doubters: 0, close: 1.6, sleepers: 3, best: 11 },
  { seed: 3561083, people: 15, starters: 2, doubters: 0, close: 1.65, sleepers: 4, best: 12 },
  { seed: 4257838, people: 16, starters: 2, doubters: 2, close: 1.7, sleepers: 3, best: 11 },
  { seed: 4946421, people: 17, starters: 2, doubters: 2, close: 1.8, sleepers: 4, best: 13 },
  { seed: 5641733, people: 18, starters: 2, doubters: 2, close: 1.8, sleepers: 5, best: 13 },
  { seed: 6350256, people: 19, starters: 2, doubters: 3, close: 1.85, sleepers: 5, best: 14 },
  // The festival: some have a megaphone
  { seed: 53424, people: 10, starters: 1, doubters: 0, close: 1.6, helpers: 1, best: 6 },
  { seed: 752055, people: 12, starters: 1, doubters: 0, close: 1.7, helpers: 1, best: 8 },
  { seed: 1482706, people: 13, starters: 2, doubters: 0, close: 1.6, helpers: 1, best: 7 },
  { seed: 2185372, people: 14, starters: 2, doubters: 0, close: 1.6, helpers: 2, best: 8 },
  { seed: 2872117, people: 15, starters: 2, doubters: 0, close: 1.7, helpers: 2, best: 10 },
  { seed: 3561484, people: 16, starters: 2, doubters: 2, close: 1.8, helpers: 2, best: 11 },
  { seed: 4253014, people: 17, starters: 2, doubters: 2, close: 1.8, helpers: 2, best: 12 },
  { seed: 4965031, people: 18, starters: 3, doubters: 0, close: 1.7, helpers: 2, best: 11 },
  { seed: 5686181, people: 18, starters: 3, doubters: 2, close: 1.8, helpers: 3, best: 11 },
  { seed: 6356513, people: 20, starters: 3, doubters: 2, close: 1.85, helpers: 3, best: 12 },
  // The valley: all of it
  { seed: 61892, people: 14, starters: 2, doubters: 2, close: 1.7, helpers: 1, sleepers: 2, best: 10 },
  { seed: 763747, people: 15, starters: 2, doubters: 2, close: 1.7, helpers: 1, sleepers: 3, best: 11 },
  { seed: 1474473, people: 16, starters: 2, doubters: 2, close: 1.8, helpers: 2, sleepers: 3, best: 12 },
  { seed: 2167730, people: 17, starters: 2, doubters: 3, close: 1.8, helpers: 1, sleepers: 3, best: 12 },
  { seed: 2865479, people: 18, starters: 2, doubters: 3, close: 1.85, helpers: 2, sleepers: 3, best: 14 },
  { seed: 3568297, people: 18, starters: 3, doubters: 2, close: 1.8, helpers: 2, sleepers: 3, best: 12 },
  { seed: 4273946, people: 19, starters: 3, doubters: 3, close: 1.85, helpers: 2, sleepers: 3, best: 11 },
  { seed: 4968663, people: 20, starters: 3, doubters: 3, close: 1.85, helpers: 2, sleepers: 4, best: 13 },
  { seed: 5665192, people: 20, starters: 3, doubters: 4, close: 1.9, helpers: 3, sleepers: 4, best: 14 },
  { seed: 6365934, people: 20, starters: 3, doubters: 4, close: 1.95, helpers: 2, sleepers: 4, best: 14 },
]

export const LEVELS = levels.length

/** Rumours of the day have numbers of their own, far beyond the others. */
const DAYS = 20000
export function today(now = new Date()) {
  return DAYS + Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 0, 1)) / 86400000)
}
export const isDaily = (number: number) => number >= DAYS - 5000

export const placeOf = (number: number): Place => places[number <= LEVELS ? Math.floor((number - 1) / EACH) : number % places.length].id

/** Plays the way most people first try: talk to whoever makes the most difference right now. */
function obvious(group: Group) {
  const everyone = (1 << group.people) - 1
  let heard = group.starters
  let told = 0
  let turn = 0
  while (spreading(group, heard, told)) {
    const next = catching(group, heard, told, turn)
    const worth = (person: number) => {
      const news = learning(group, heard, told, turn, person)
      return size(news & next) * 100 + size(news) * 10 + size(group.friends[person])
    }
    const free = members(everyone & ~(heard | told | sleeping(group, turn)))
    if (free.length) told |= learning(group, heard, told, turn, free.sort((a, b) => worth(b) - worth(a))[0])
    heard |= catching(group, heard, told, turn)
    turn++
  }
  return group.people - size(heard)
}

const made = new Map<number, Level>()

/** Levels are counted from 1. After the last one there are always more, and they're the same for everybody. */
export function levelAt(number: number): Level {
  if (number <= LEVELS) return levels[number - 1]
  const known = made.get(number)
  if (known) return known
  let top: Level | null = null
  let most = -1
  for (let i = 0; i < 70; i++) {
    const recipe: Recipe = {
      seed: number * 1000 + i,
      people: 14 + (number % 7),
      starters: 1 + (number % 4 ? 1 : 0),
      doubters: (number * 3) % 5,
      close: 1.7 + (number % 3) * 0.1,
      helpers: number % 3,
      sleepers: (number >> 1) % 4,
    }
    const group = gather(recipe)
    const solved = mostSaved(group, 12000)
    if (!solved || solved.best / recipe.people > 0.82) continue
    const gain = solved.best - obvious(group)
    if (gain > most) [top, most] = [{ ...recipe, best: solved.best }, gain]
  }
  const level = top ?? levels[LEVELS - 1]
  made.set(number, level)
  return level
}
