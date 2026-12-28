import type { CSSProperties } from 'react'
import { burst, Face, type Mood } from './Face.tsx'
import { catching, has, size, sleeping, type Group, type Moment } from './group.ts'
import type { Layout } from './layout.ts'
import type { Person } from './people.ts'

const described = { easy: 'hasn’t heard it', uneasy: 'about to hear it', heard: 'believes the rumour', told: 'knows the truth', asleep: 'asleep' }

interface Props {
  layout: Layout
  group: Group
  people: Person[]
  now: Moment
  /** The truth on its way from somebody with a megaphone to their friends. */
  passing: Array<[number, number]>
  /** Everybody the rumour is on its way to. */
  spreading: number
  over: boolean
  /** Nobody can be picked just now. */
  closed: boolean
  /** Who can be picked. Anybody who hasn't heard anything, unless this says otherwise. */
  open?: number
  /** Who has been picked so far. */
  picked?: number
  onPick: (person: number) => void
}

/** The crowd: a line between every two friends, and a face for each of them. */
export function Board({ layout, group, people, now, passing, spreading, over, closed, open, picked = 0, onPick }: Props) {
  const risk = catching(group, now.heard, now.told, now.turn)
  const dozing = sleeping(group, now.turn)
  const mood = (person: number): Mood =>
    has(now.heard, person) ? 'heard' : has(now.told, person) ? 'told' : has(dozing, person) && !over ? 'asleep' : has(risk, person) && !over ? 'uneasy' : 'easy'

  return (
    <div className="crowd" style={{ '--face': `${layout.face}px` } as CSSProperties}>
      <svg className="links" aria-hidden="true">
        {group.links.map(([a, b]) => {
          // Lines run from whoever knows to whoever doesn't, so the dashes move the right way.
          const [from, to] = has(now.heard, b) && !has(now.heard, a) ? [b, a] : [a, b]
          const [[x1, y1], [x2, y2]] = [layout.places[from], layout.places[to]]
          const bend = ((a * 7 + b * 13) % 5) - 2
          const way = has(now.heard, from) ? (has(now.heard, to) ? 'known' : has(now.told, to) ? 'shut' : has(risk, to) ? 'live' : 'half') : 'quiet'
          return <path key={`${a} ${b}`} className={way} d={`M${x1} ${y1}Q${(x1 + x2) / 2 - (y2 - y1) * 0.035 * bend} ${(y1 + y2) / 2 + (x2 - x1) * 0.035 * bend} ${x2} ${y2}`} />
        })}
      </svg>
      {passing.map(([from, to]) => (
        <span
          key={`truth ${to}`}
          className="flying truly"
          style={{ '--x1': `${layout.places[from][0]}px`, '--y1': `${layout.places[from][1]}px`, '--x2': `${layout.places[to][0]}px`, '--y2': `${layout.places[to][1]}px` } as CSSProperties}
        />
      ))}
      {spreading > 0 &&
        group.links.flatMap(([a, b]) =>
          [
            [a, b],
            [b, a],
          ]
            .filter(([from, to]) => has(now.heard, from) && has(spreading, to))
            .map(([from, to]) => (
              <span
                key={`${from} ${to}`}
                className="flying"
                style={{ '--x1': `${layout.places[from][0]}px`, '--y1': `${layout.places[from][1]}px`, '--x2': `${layout.places[to][0]}px`, '--y2': `${layout.places[to][1]}px` } as CSSProperties}
              />
            )),
        )}
      {people.map((person, i) => {
        const feeling = mood(i)
        const doubt = has(group.doubters, i) ? Math.max(1, 2 - size(group.friends[i] & now.heard)) : 0
        const loud = has(group.helpers, i)
        const shut = feeling === 'heard' || feeling === 'told' || feeling === 'asleep' || over || closed || (open !== undefined && !has(open, i))
        const naps = feeling === 'asleep' ? group.asleep[i] - now.turn : 0
        return (
          <button
            key={person.name}
            type="button"
            className={`person ${feeling}${has(picked, i) ? ' picked' : ''}`}
            aria-disabled={shut}
            aria-pressed={open === undefined ? undefined : has(picked, i)}
            aria-label={`${person.name}, ${described[feeling]}${naps ? ` for ${naps === 1 ? '1 more turn' : `${naps} more turns`}` : ''}${doubt && feeling !== 'heard' && feeling !== 'told' ? `, needs to hear it from ${doubt} more` : ''}${loud ? ', has a megaphone' : ''}. ${size(group.friends[i])} friends`}
            style={{ '--x': `${layout.places[i][0]}px`, '--y': `${layout.places[i][1]}px`, '--i': i } as CSSProperties}
            onClick={() => !closed && (open === undefined || has(open, i)) && onPick(i)}
          >
            <Face person={person} mood={feeling} needs={doubt} naps={naps} loud={loud} />
          </button>
        )
      })}
      <svg className="hush" aria-hidden="true">
        <clipPath id="in-circle">
          <path d="M-20-20H120V56H96.6A47 47 0 0 1 3.4 56H-20Z" />
        </clipPath>
        <clipPath id="in-burst">
          <path d={burst} />
          <path d="M-20-20H120V50H-20Z" />
        </clipPath>
      </svg>
    </div>
  )
}
