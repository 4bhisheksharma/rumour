import { pick, seeded, shuffle } from './kit/maths.ts'

const names = [
  'Sita', 'Raju', 'Mei', 'Tom', 'Aarav', 'Nadia', 'Bishal', 'Ines', 'Kofi', 'Puja', 'Leo', 'Suman', 'Hana', 'Dipak', 'Zoe', 'Rohan', 'Amara', 'Prakash', 'Yuki', 'Elif', 'Sagar', 'Clara', 'Tenzin', 'Rita',
  'Mateo', 'Anju', 'Farid', 'Nora', 'Gopal', 'Lucia', 'Dawa', 'Sam', 'Kabita', 'Ivan', 'Sushma', 'Ada', 'Manoj', 'Freya', 'Binod', 'Salma',
]

export const styles = ['crop', 'side', 'long', 'bob', 'bun', 'curls', 'tail', 'plaits', 'topi', 'beanie', 'scarf', 'bald', 'spiky', 'quiff'] as const
export type Style = (typeof styles)[number]

export interface Person {
  name: string
  skin: string
  hair: string
  shirt: string
  hat: string
  style: Style
  glasses: boolean
  beard: 'none' | 'beard' | 'moustache'
  tika: boolean
}

const skins = ['#f7d5b5', '#efc39c', '#e0ab7d', '#cc9163', '#b27749', '#8f5a38', '#70432b']
const hairs = ['#231714', '#231714', '#2f1e17', '#3c251a', '#5b3620', '#8a5429', '#c08a45', '#a8a29b', '#e8e2d6', '#a8432a']
const shirts = ['#1f9e8f', '#3f74d6', '#4f9b46', '#7d5fc4', '#ee93bb', '#33436b', '#f7f3ea', '#58b4dc', '#8a6b4f']
const hats = ['#33436b', '#1f9e8f', '#7d5fc4', '#4f9b46', '#8c3a5a']

/** The people in a level. The same level always has the same faces. */
export function crowd(seed: number, count: number): Person[] {
  const random = seeded(seed * 31 + 5)
  const order = shuffle(random, names)
  let looks: Style[] = []
  return Array.from({ length: count }, (_, i) => {
    // Goes through every hairstyle before any comes round again.
    if (!looks.length) looks = shuffle(random, styles)
    const style = looks.pop()!
    const short = ['crop', 'side', 'topi', 'beanie', 'bald', 'spiky', 'quiff', 'curls'].includes(style)
    const roll = random()
    return {
      name: order[i],
      skin: pick(random, skins),
      hair: style === 'bald' ? pick(random, ['#a8a29b', '#e8e2d6', '#2f1e17']) : pick(random, hairs),
      shirt: pick(random, shirts),
      hat: pick(random, hats),
      style,
      glasses: random() < 0.22,
      beard: short && roll < 0.24 ? 'beard' : short && roll < 0.4 ? 'moustache' : 'none',
      tika: random() < 0.16,
    }
  })
}
