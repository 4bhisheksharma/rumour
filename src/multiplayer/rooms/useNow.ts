import { useEffect, useState } from 'react'
import type { Room } from './room.ts'

/** The time both players share, looked at a few times a second. */
export function useNow(room: Room, every = 100) {
  const [now, setNow] = useState(room.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(room.now()), every)
    return () => clearInterval(timer)
  }, [room, every])
  return now
}
