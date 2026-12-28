import { memo, type ReactNode } from 'react'
import type { Person, Style } from './people.ts'

export type Mood = 'easy' | 'uneasy' | 'heard' | 'told' | 'asleep'

const INK = '#2b1d14'

/** A spiky edge, like a shout in a comic. */
const spikes = Array.from({ length: 33 }, (_, i) => {
  const angle = (i / 32) * Math.PI * 2
  const reach = i % 2 ? 44 : 50.5 + (i % 4 ? 1.5 : 0)
  return `${(50 + Math.cos(angle) * reach).toFixed(1)} ${(50 + Math.sin(angle) * reach).toFixed(1)}`
})
export const burst = `M${spikes.join('L')}Z`
/** The bottom half of each edge, drawn again over the shirt. */
const hems = { burst: `M${spikes.slice(0, 17).join('L')}`, circle: 'M97 50A47 47 0 0 1 3 50' }

const parted = 'M28 49C24 28 37 15 50 15C63 15 76 28 72 49C70 41 65 34 50 23C35 34 30 41 28 49Z'
const pulled = 'M28 45C26 27 37 15 50 15C63 15 74 27 72 45C69 34 61 27 50 27C39 27 31 34 28 45Z'
const sides = 'M28.5 47C27 42 27 38 29 34L33.5 35C32 39 31.5 42 31 46ZM71.5 47C73 42 73 38 71 34L66.5 35C68 39 68.5 42 69 46Z'
const curls = [
  [28, 40, 8], [29, 29, 8.5], [37, 20, 8.5], [48, 15, 9], [60, 17, 8.5], [69, 25, 8.5], [73, 37, 8],
]

/** Hair that sits behind the head, and hair or a hat that sits in front. */
const cuts: Record<Style, (hat: string) => [ReactNode, ReactNode]> = {
  crop: () => [null, <path key="f" d="M28 46C24 26 36 14 51 14C67 14 76 27 72 46C70 40 68 35 64 31C55 35 43 35 36 31C32 35 30 40 28 46Z" />],
  side: () => [null, <path key="f" d="M27 48C22 26 36 12 52 13C69 13 77 28 73 47C71 41 69 36 66 32C57 33 47 30 41 24C40 32 34 37 31 40C29 42 28 45 27 48Z" />],
  long: () => [<path key="b" d="M26 44C21 21 38 11 51 11C66 11 79 22 74 45C74 60 81 72 78 85C66 91 34 91 22 85C19 72 26 60 26 44Z" />, <path key="f" d={parted} />],
  bob: () => [
    <path key="b" d="M25 45C20 21 37 10 51 11C67 11 80 22 75 46C78 56 78 64 74 69L26 69C22 64 22 56 25 45Z" />,
    <path key="f" d="M28 46C25 26 37 14 50 14C63 14 75 26 72 46C71 42 70 39 68 37C58 41 42 41 32 37C30 39 29 42 28 46Z" />,
  ],
  bun: () => [<circle key="b" cx="50" cy="12" r="10" />, <path key="f" d={pulled} />],
  curls: () => [
    null,
    <g key="f">
      {curls.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} />
      ))}
      <g stroke="none">
        {curls.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r - 1} />
        ))}
        <path d="M34 34C40 28 60 28 67 34C68 24 58 18 50 18C41 18 33 24 34 34Z" />
      </g>
    </g>,
  ],
  tail: () => [<path key="b" d="M64 18C84 10 93 28 86 47C84 58 77 60 74 53C79 43 74 34 62 30Z" />, <path key="f" d={pulled} />],
  plaits: () => [
    <g key="b">
      {[25, 75].map((x) => [80, 70, 60, 50].map((y, i) => <ellipse key={x + y} cx={x + (x < 50 ? -1 : 1) * (3 - i)} cy={y} rx="5.5" ry="7" />))}
    </g>,
    <path key="f" d={parted} />,
  ],
  topi: (hat) => [
    null,
    <g key="f">
      <path d={sides} />
      <path d="M26.5 37L33 13C41 7 62 6 69 14L74 36C60 29 42 29 26.5 37Z" fill={hat} />
      <path d="M35 27l3-4 3 4-3 4ZM46 24.5l3-4 3 4-3 4ZM57 25l3-4 3 4-3 4ZM40 15l2.5-3 2.5 3-2.5 3ZM53 14l2.5-3 2.5 3-2.5 3Z" fill="#fff" stroke="none" />
    </g>,
  ],
  beanie: (hat) => [
    null,
    <g key="f">
      <path d={sides} />
      <circle cx="50" cy="8" r="5.5" fill="#fff" />
      <path d="M28 36C26 18 37 10 50 10C63 10 74 18 72 36Z" fill={hat} />
      <path d="M26 40C24 33 28 32 50 32C72 32 76 33 74 40C60 36.5 40 36.5 26 40Z" fill="#fff" />
    </g>,
  ],
  scarf: (hat) => [
    <path key="b" d="M50 9C71 9 81 28 78 48C78 68 77 80 73 88L27 88C23 80 22 68 22 48C19 28 29 9 50 9Z" fill={hat} />,
    <path
      key="f"
      fillRule="evenodd"
      d="M50 9C71 9 81 28 78 48C77 66 66 80 50 80C34 80 23 66 22 48C19 28 29 9 50 9ZM50 25C39 25 32 35 32 48C32 61 40 70 50 70C60 70 68 61 68 48C68 35 61 25 50 25Z"
      fill={hat}
    />,
  ],
  bald: () => [null, <path key="f" d="M28.5 53C23 45 24 37 30 34C32 41 31.5 47 31 53ZM71.5 53C77 45 76 37 70 34C68 41 68.5 47 69 53Z" />],
  spiky: () => [null, <path key="f" d="M28 46L23 31L32 31L31 16L41 23L50 9L58 22L69 14L68 29L78 30L72 46C70 39 67 35 63 33C54 37 45 37 37 33C33 35 30 40 28 46Z" />],
  quiff: () => [null, <path key="f" d="M28 46C24 35 28 28 34 27C31 15 46 8 59 11C72 14 78 26 72 46C70 39 68 35 65 32C55 35 43 35 36 31C32 34 30 40 28 46Z" />],
}

function Features({ mood, beard, dark }: { mood: Mood; beard: Person['beard']; dark: boolean }) {
  const lip = beard === 'beard' ? '#fff' : INK
  const brow = dark ? '#1b100b' : INK
  if (mood === 'heard')
    return (
      <>
        <g className="eyes">
          <circle cx="41.5" cy="47" r="5.6" fill="#fff" />
          <circle cx="58.5" cy="47" r="5.6" fill="#fff" />
          <circle cx="42.3" cy="47" r="2.5" fill={INK} stroke="none" />
          <circle cx="57.7" cy="47" r="2.5" fill={INK} stroke="none" />
        </g>
        <path d="M35 38C38 34.5 43 34.5 46 37M54 37C57 34.5 62 34.5 65 38" fill="none" stroke={brow} strokeWidth="2.6" />
        <g className="talk">
          <path d="M40.5 58C46 56.5 54 56.5 59.5 58C59.5 66 55.5 70 50 70C44.5 70 40.5 66 40.5 58Z" fill="#6d1a16" />
          <path d="M44.5 66.5C47 63.5 53 63.5 55.5 66.5C54 69 46 69 44.5 66.5Z" fill="#ff8f87" stroke="none" />
        </g>
      </>
    )
  if (mood === 'told')
    return (
      <>
        <path d="M37.5 48C39.5 43.8 44 43.8 46 48M54 48C56 43.8 60.5 43.8 62.5 48" fill="none" stroke={brow} strokeWidth="2.8" />
        <path d="M41 58.5C45 65 55 65 59 58.5" fill="none" stroke={lip} strokeWidth="2.8" />
      </>
    )
  if (mood === 'asleep')
    return (
      <>
        <path d="M37.5 47C39.5 50.500 44 50.500 46 47M54 47C56 50.500 60.500 50.500 62.500 47" fill="none" stroke={brow} strokeWidth="2.6" />
        <ellipse className="snore" cx="50" cy="61.500" rx="3.400" ry="2.800" fill="#6d1a16" />
      </>
    )
  return (
    <>
      <g className="eyes">
        <circle cx="42" cy="48" r="2.7" fill={brow} stroke="none" />
        <circle cx="58" cy="48" r="2.7" fill={brow} stroke="none" />
      </g>
      {mood === 'uneasy' ? (
        <>
          <path d="M37 41.5L45 38M63 41.5L55 38" fill="none" stroke={brow} strokeWidth="2.6" />
          <path d="M43 63C45 59.5 48 59.5 50 61.5C52 63.5 55 63.5 57 60" fill="none" stroke={lip} strokeWidth="2.6" />
        </>
      ) : (
        <path d="M44 60C47 63.5 53 63.5 56 60" fill="none" stroke={lip} strokeWidth="2.6" />
      )}
    </>
  )
}

export const Face = memo(function Face({ person, mood, needs, naps, loud }: { person: Person; mood: Mood; needs: number; naps: number; loud: boolean }) {
  const { skin, hair, shirt, hat, style, glasses, beard, tika } = person
  const [back, front] = cuts[style](hat)
  const dark = skin === '#70432b' || skin === '#8f5a38'
  return (
    <svg className={`face ${mood}`} viewBox="0 0 100 100" aria-hidden="true">
      {mood === 'heard' ? <path className="disc" d={burst} /> : <circle className="disc" cx="50" cy="50" r="47" />}
      <g className="bust" clipPath={mood === 'heard' ? 'url(#in-burst)' : 'url(#in-circle)'} stroke={INK} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
        <g className="head">
          <g fill={hair}>{back}</g>
        </g>
        <path d="M17 102C18 84 32 77 50 77C68 77 82 84 83 102Z" fill={shirt} />
        <path d="M42.5 66V76C42.5 83 57.5 83 57.5 76V66Z" fill={skin} />
        <g className="head">
          {style !== 'scarf' && <path d="M30 43C24 42 23 54 31 55ZM70 43C76 42 77 54 69 55Z" fill={skin} />}
          <path d="M50 21C64 21 71.5 33 71.5 47C71.5 62 62 72.5 50 72.5C38 72.5 28.5 62 28.5 47C28.5 33 36 21 50 21Z" fill={skin} />
          <g fill={hair}>
            {beard === 'beard' && <path d="M28.5 47C28 67 38 75 50 75C62 75 72 67 71.5 47C69 55 65 57 60 56C54 54 46 54 40 56C35 57 31 55 28.5 47Z" />}
            {beard === 'moustache' && mood !== 'heard' && <path d="M39 58.5C42 53.5 48 53.5 50 56C52 53.5 58 53.5 61 58.5C57 60 53 59.5 50 58.5C47 59.5 43 60 39 58.5Z" />}
          </g>
          <Features mood={mood} beard={beard} dark={dark} />
          {tika && <ellipse cx="50" cy="34.5" rx="2" ry="3" fill="#c5262b" stroke="none" />}
          <g fill={hair}>{front}</g>
          {glasses && (
            <g fill="rgb(255 255 255 / 0.22)">
              <circle cx="41" cy="48" r="8" />
              <circle cx="59" cy="48" r="8" />
              <path d="M49 47.5C49.5 46.5 50.5 46.5 51 47.5" fill="none" />
            </g>
          )}
        </g>
      </g>
      <path className="disc hem" d={mood === 'heard' ? hems.burst : hems.circle} />
      {mood === 'told' && (
        <g className="badge">
          <circle cx="83" cy="82" r="14" fill={INK} stroke="#fff" strokeWidth="3" />
          <path d="M76.5 82.5 81 87 90 77.5" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {naps > 0 && (
        <>
          <g className="dreams">
            <path d="M74 14H84L74 26H84" />
            <path d="M88 1H95L88 9.500H95" />
          </g>
          <g className="badge" key={naps}>
            <circle cx="83" cy="82" r="14" fill="#46558c" stroke="#fff" strokeWidth="3" />
            <text x="83" y="89" textAnchor="middle" fill="#fff">
              {naps}
            </text>
          </g>
        </>
      )}
      {loud && mood !== 'told' && mood !== 'heard' && (
        <g className="badge">
          <circle cx="83" cy="82" r="14" fill="#fff" stroke={INK} strokeWidth="2.6" />
          <path d="M75.500 79.500V85.500H79L86.500 90V75L79 79.500ZM78 86L79.500 90.500M90 79.500a4.500 4.500 0 0 1 0 6" fill="none" stroke={INK} strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {needs > 0 && mood !== 'told' && mood !== 'heard' && (
        <g className="badge" key={needs}>
          <circle cx="83" cy="82" r="14" fill="#fff" stroke={INK} strokeWidth="2.6" />
          <text x="83" y="89" textAnchor="middle" fill={INK}>
            {needs}
          </text>
        </g>
      )}
    </svg>
  )
})
