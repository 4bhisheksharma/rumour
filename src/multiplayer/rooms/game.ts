import type { ComponentType, ReactNode } from 'react'
import type { GameId, Over, Room, Round, Seat, State } from './room.ts'

export interface Playing {
  room: Room
  state: State
  round: Round
  /** Set once the match is over. The game stays behind the words. */
  over: Over | null
  /** What the other player is called. */
  other: string
}

export interface Ending {
  title: string
  text: string
}

/** What each site adds to the rooms: its words, its sounds and the game itself. */
export interface Versus {
  id: GameId
  name: string
  title: string
  says: string
  /** The first role goes to `round.first`, and the other one to the other player. */
  roles?: readonly [Role, Role]
  how: ReactNode
  /** How it ended, for the player at `me`. */
  ending: (over: Over, round: Round, me: Seat, other: string) => Ending
  Play: ComponentType<Playing>
  /** Painted behind everything outside a match. */
  backdrop?: ReactNode
  press: () => void
  start: () => () => void
}

export interface Role {
  name: string
  says: string
  /** Said as the match begins: "You’re the hunter". */
  you: string
}

/** Between "ready" and the start of a match, there's time to read what you are. */
export const LEAD = 4200
/** When the step that's on now begins, in the time both players share. */
export const beginsAt = ({ at, step }: Round) => at + (step === 1 ? LEAD : 0)
