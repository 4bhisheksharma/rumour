import { useEffect, useState } from 'react'
import type { Room, Round, Seat, State } from './room.ts'

export type Hands = Record<Seat, string>

/** Every step of this match that both have played, first to last. Turns stay secret until then. */
export function useHands(room: Room, { people }: State, { match, step }: Round): readonly Hands[] {
  const [seen, setSeen] = useState<{ match: number; hands: readonly Hands[] }>({ match, hands: [] })
  const known = seen.match === match ? seen.hands : []
  const both = Math.min(people.a?.played ?? 0, people.b?.played ?? 0) >= match * 100 + step ? step : step - 1
  const missing = known.length < both ? known.length + 1 : 0

  useEffect(() => {
    if (!missing) return
    let here = true
    let timer = 0
    const look = () =>
      room.hands(match, missing).then(
        (hands) => here && setSeen((now) => ({ match, hands: [...(now.match === match ? now.hands : []).slice(0, missing - 1), hands] })),
        () => here && (timer = window.setTimeout(look, 1200)),
      )
    void look()
    return () => {
      here = false
      clearTimeout(timer)
    }
  }, [room, match, missing])

  return known
}
