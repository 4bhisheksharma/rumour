import { initializeApp, setLogLevel } from 'firebase/app'
import { browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, signInAnonymously } from 'firebase/auth'
import { connectDatabaseEmulator, forceWebSockets, getDatabase, type Database } from 'firebase/database'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore/lite'

/** These only say which project to talk to, and every visitor's browser gets them. What anybody may read or write is decided by the rules in the project. */
const config = {
  apiKey: 'AIzaSyDabvKwSxmwCVPg6uKyR6qCwuio4gKhXCU',
  authDomain: 'usethiswebdotcom.firebaseapp.com',
  databaseURL: 'https://usethiswebdotcom-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'usethiswebdotcom',
  storageBucket: 'usethiswebdotcom.firebasestorage.app',
  messagingSenderId: '417230224731',
  appId: '1:417230224731:web:d496b1bc12af318a516e7e',
}

export interface Line {
  uid: string
  /** Rooms: everything that changes while people play. */
  live: Database
  /** What's kept afterwards. */
  store: Firestore
}

const session = {
  get: (key: string) => {
    try {
      return sessionStorage.getItem(key)
    } catch {
      return null
    }
  },
  set: (key: string, value: string) => {
    try {
      sessionStorage.setItem(key, value)
    } catch {
      // It only has to last until the tab closes, and the page works without it.
    }
  },
}

/** Tells two tabs of the same browser apart. It stays the same when the page is reloaded. */
export const tab = session.get('tab') ?? Math.random().toString(36).slice(2, 12).padEnd(10, '0')
session.set('tab', tab)

// After one lost connection Firebase would go on with a much older way of talking, which newer browsers complain about.
forceWebSockets()
// Whatever goes wrong is dealt with where it happens, so it needn't be written in the console as well.
setLogLevel('error')

const lines = new Map<string, Promise<Line>>()

async function dial(name: string): Promise<Line> {
  const app = initializeApp(config, name)
  // A second player in the same browser is somebody new, and is forgotten with the tab.
  const auth = initializeAuth(app, { persistence: name === 'second' ? browserSessionPersistence : [indexedDBLocalPersistence, browserLocalPersistence] })
  const live = getDatabase(app)
  const store = getFirestore(app)
  if (import.meta.env.VITE_EMULATORS) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectDatabaseEmulator(live, '127.0.0.1', 9000)
    connectFirestoreEmulator(store, '127.0.0.1', 8080)
  }
  await auth.authStateReady()
  const { uid } = auth.currentUser ?? (await signInAnonymously(auth)).user
  return { uid, live, store }
}

/** Signs in without an account. `anew` gives this tab a player of its own, for when two people share a browser. */
export function connect(anew = false): Promise<Line> {
  if (anew) session.set('second', 'yes')
  const name = session.get('second') ? 'second' : 'first'
  const known = lines.get(name)
  if (known) return known
  const line = dial(name)
  lines.set(name, line)
  // It can be tried again once there's a connection.
  line.catch(() => lines.delete(name))
  return line
}
