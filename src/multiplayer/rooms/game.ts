import type { ComponentType, ReactNode } from 'react'
import type { Kept } from './record.ts'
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
  /** For games that can be played in more than one way. The first is how it's played unless they choose another, and `roles` above are left out. */
  modes?: readonly Mode[]
  how: ReactNode
  /** For games where both are on the same side: `a` means it went well, and `draw` that it didn't. */
  coop?: {
    /** Above the games this player remembers. */
    past: string
    line: (kept: Kept) => string
    /** On the button after a match, by how it went. */
    again: (well: boolean) => string
  }
  /** How it ended, for the player at `me`. */
  ending: (over: Over, round: Round, me: Seat, other: string) => Ending
  Play: ComponentType<Playing>
  /** Painted behind everything outside a match. */
  backdrop?: ReactNode
  press: () => void
  start: () => () => void
}

export interface Mode {
  /** Kept with the match: small letters, at most twelve. */
  id: string
  name: string
  says: string
  roles?: readonly [Role, Role]
}

/** What this way of playing says, and who does what in it. */
export function played({ modes, says, roles }: Versus, mode: string | undefined): { id: string; says: string; roles?: readonly [Role, Role] } {
  return modes ? (modes.find(({ id }) => id === mode) ?? modes[0]) : { id: '', says, roles }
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
