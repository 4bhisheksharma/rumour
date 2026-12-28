import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore/lite'
import { connect } from './firebase.ts'
import type { GameId } from './room.ts'

/** A finished match, as one of the two players remembers it. */
export interface Kept {
  id: string
  against: string
  result: 'won' | 'lost' | 'drew'
  /** A few words about how it ended. */
  note: string
  at: number
}

/** The last matches this player finished, newest first. */
export async function recent(game: GameId, most = 30): Promise<Kept[]> {
  const { uid, store } = await connect()
  const found = await getDocs(query(collection(store, 'players', uid, game), orderBy('at', 'desc'), limit(most)))
  return found.docs.map((one) => {
    const data = one.data() as Omit<Kept, 'id' | 'at'> & { at: Timestamp }
    return { ...data, id: one.id, at: data.at.toMillis() }
  })
}

/** Keeps a finished match. The same match is only ever kept once. */
export async function keep(game: GameId, name: string, { id, ...match }: Omit<Kept, 'at'>) {
  const { uid, store } = await connect()
  await Promise.all([setDoc(doc(store, 'players', uid), { name, at: serverTimestamp() }), setDoc(doc(store, 'players', uid, game, id), { ...match, at: serverTimestamp() })])
}
