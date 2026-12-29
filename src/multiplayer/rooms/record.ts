import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, writeBatch, type Timestamp } from 'firebase/firestore/lite'
import { recall, remember } from '../../kit/memory.ts'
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

type Finished = Omit<Kept, 'at'>
interface Waiting {
  name: string
  match: Finished
}

/** The last matches this player finished, newest first. */
export async function recent(game: GameId, most = 30): Promise<Kept[]> {
  const { uid, store } = await connect()
  // Matches that ended without a connection are written down now.
  const waiting = recall<Waiting[]>('waiting', [])
  remember('waiting', [])
  for (const { name, match } of waiting) await keep(game, name, match)
  const found = await getDocs(query(collection(store, 'players', uid, game), orderBy('at', 'desc'), limit(most)))
  return found.docs.map((one) => {
    const data = one.data() as Omit<Kept, 'id' | 'at'> & { at: Timestamp }
    return { ...data, id: one.id, at: data.at.toMillis() }
  })
}

/** Keeps a finished match. The same match is only ever kept once. Without a connection it waits until next time. */
export async function keep(game: GameId, name: string, match: Finished) {
  try {
    const { uid, store } = await connect()
    const { id, ...rest } = match
    await Promise.all([setDoc(doc(store, 'players', uid), { name, at: serverTimestamp() }), setDoc(doc(store, 'players', uid, game, id), { ...rest, at: serverTimestamp() })])
  } catch (error) {
    // A refusal means it's there already, and trying again wouldn't change that.
    if ((error as { code?: string }).code !== 'permission-denied') remember('waiting', [...recall<Waiting[]>('waiting', []), { name, match }].slice(-20))
  }
}

/** Deletes everything that's kept about this player: the name, and every match. */
export async function forget(game: GameId) {
  const { uid, store } = await connect()
  remember('waiting', [])
  for (;;) {
    const { docs } = await getDocs(query(collection(store, 'players', uid, game), limit(400)))
    if (!docs.length) break
    const batch = writeBatch(store)
    for (const one of docs) batch.delete(one.ref)
    await batch.commit()
  }
  await deleteDoc(doc(store, 'players', uid))
}
