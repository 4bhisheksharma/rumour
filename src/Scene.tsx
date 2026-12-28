import { memo, type ReactNode } from 'react'
import { between, pick, seeded, type Random } from './kit/maths.ts'
import type { Place } from './levels.ts'

/**
 * Where the friends live, painted in a few shades of the page's own colour so it never argues with the faces.
 * Everything stands along the bottom edge. Tall pages see the middle of it, wide ones all of it.
 */
const WIDE = 1600
const HIGH = 900

/** Rolling ground: a soft wave from one side to the other. */
function hill(y: number, swell: number, seed: number) {
  const random = seeded(seed)
  const steps = 8
  const points = Array.from({ length: steps + 1 }, (_, i) => [(i / steps) * WIDE, y + (random() - 0.5) * swell * 2])
  let path = `M0 ${HIGH}V${points[0][1].toFixed(0)}`
  for (let i = 1; i <= steps; i++) {
    const [[x1, y1], [x2, y2]] = [points[i - 1], points[i]]
    const middle = ((x1 + x2) / 2).toFixed(0)
    path += `C${middle} ${y1.toFixed(0)} ${middle} ${y2.toFixed(0)} ${x2.toFixed(0)} ${y2.toFixed(0)}`
  }
  return `${path}V${HIGH}Z`
}

function Tree({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-4 6V-40H4V6Z" />
      <path d="M0-128c25 0 42 19 40 42 13 13 8 38-13 43-14 9-40 9-54 0-21-5-26-30-13-43-2-23 15-42 40-42Z" />
    </g>
  )
}

function Pine({ x, y, size }: { x: number; y: number; size: number }) {
  return <path transform={`translate(${x} ${y}) scale(${size})`} d="M-5 8V-12H-34L-14-46H-27L-9-78H-19L0-118 19-78H9L27-46H14L34-12H5V8Z" />
}

/** A row of houses shoulder to shoulder. No two are quite alike. */
function row(random: Random, y: number, low: number, high: number, lit: number) {
  const houses: ReactNode[] = []
  for (let x = -20; x < WIDE; ) {
    const wide = Math.round(between(random, 84, 148))
    const tall = Math.round(between(random, low, high))
    const roof = Math.round(between(random, 26, 58))
    const top = y - tall
    const flat = random() < 0.25
    const chimney = x + wide * pick(random, [0.2, 0.68])
    const outline = flat ? `M${x} ${HIGH}V${top}h${-5}v-12h${wide + 10}v12h-5V${HIGH}Z` : `M${x} ${HIGH}V${top}h-7L${x + wide / 2} ${top - roof}l${wide / 2 + 7} ${roof}h-7V${HIGH}Z`
    const across = wide > 116 ? 3 : 2
    const windows: ReactNode[] = []
    for (let level = 0; level < Math.floor(tall / 58); level++)
      for (let i = 0; i < across; i++) {
        const gap = wide / across
        windows.push(<rect key={`${level} ${i}`} className={random() < lit ? 'lit' : 'pane'} x={x + gap * (i + 0.5) - 9} y={top + 20 + level * 56} width="18" height="26" rx="3" />)
      }
    houses.push(
      <g key={x}>
        {!flat && <rect x={chimney} y={top - roof - 4} width="13" height={roof} />}
        <path d={outline} />
        {windows}
      </g>,
    )
    x += wide + (random() < 0.3 ? between(random, 26, 60) : 0)
  }
  return houses
}

function street() {
  return (
    <>
      <circle className="glow" cx="985" cy="452" r="128" />
      <g className="far">{row(seeded(12), 760, 90, 180, 0.4)}</g>
      <g className="mid">
        {[88, 402, 664, 905, 1180, 1492].map((x, i) => (
          <Tree key={x} x={x} y={842} size={1 + (i % 3) * 0.16} />
        ))}
      </g>
      <path className="near" d={hill(836, 6, 3)} />
    </>
  )
}

function school() {
  return (
    <>
      <path className="far" d={hill(664, 46, 21)} />
      <g className="mid">
        <path d="M560 900V706H698V648H690L800 560 910 648H902V706H1040V900Z" />
        <path d="M797 562V484H803V562Z" />
        <circle className="lit" cx="800" cy="634" r="25" />
        {[590, 634, 726, 850, 942, 986].map((x) => (
          <rect key={x} className="pane" x={x} y="736" width="24" height="34" rx="3" />
        ))}
        <path className="lit" d="M782 900V776a18 18 0 0 1 36 0V900Z" />
        {[64, 214, 392, 1130, 1310, 1520].map((x, i) => (
          <Tree key={x} x={x} y={812 + (i % 2) * 18} size={1.1 + (i % 3) * 0.2} />
        ))}
      </g>
      <path className="lit wave" d="M803 486c22-9 34 9 58 0v32c-24 9-36-9-58 0Z" />
      <path className="near" d={hill(832, 12, 8)} />
      <path className="line" d="M1126 846V782H1236V846M268 846V782H378V846" />
    </>
  )
}

function market() {
  const stalls = [40, 296, 560, 806, 1062, 1318]
  return (
    <>
      <g className="far">{row(seeded(5), 730, 110, 190, 0.2)}</g>
      {stalls.map((x, n) => (
        <g key={x} transform={`translate(${x} ${n % 2 ? 6 : 0})`}>
          <path className="mid" d="M14 900V700H26V816H194V700H206V900Z" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} className={i % 2 ? 'lit' : 'near'} d={`M${18 + i * 31} 664H${49 + i * 31}L${(i - 3) * 40 + 150} 726a20 17 0 0 1-40 0Z`} />
          ))}
          {[44, 74, 104, 134, 164].map((dx, i) => (
            <circle key={dx} className={(i + n) % 2 ? 'lit' : 'near'} cx={dx + 6} cy="806" r={12 + ((i * 7 + n * 5) % 5)} />
          ))}
        </g>
      ))}
      <path className="near" d={hill(842, 4, 2)} />
    </>
  )
}

function night() {
  const random = seeded(77)
  return (
    <>
      <path className="glow" d="M985 196a62 62 0 1 0 62 78 50 50 0 0 1-62-78Z" />
      {Array.from({ length: 46 }, (_, i) => (
        <circle key={i} className="star" cx={(random() * WIDE).toFixed(0)} cy={(random() * 560).toFixed(0)} r={(1.4 + random() * 2.2).toFixed(1)} style={{ animationDelay: `${(-random() * 6).toFixed(1)}s` }} />
      ))}
      <path className="far" d={hill(640, 60, 14)} />
      <g className="mid">{row(seeded(31), 792, 80, 170, 0.34)}</g>
      <path className="near" d={hill(846, 6, 6)} />
    </>
  )
}

/** A temple with tiered roofs, the way they're built in Kathmandu. */
function Temple({ x, size }: { x: number; size: number }) {
  return (
    <g transform={`translate(${x} 900) scale(${size})`}>
      <path d="M-150 0V-26H-128V-50H-106V-74H106V-50H128V-26H150V0Z" />
      <path d="M-66-70V-148H66V-70ZM-46-172V-226H46V-172ZM-28-250V-288H28V-250Z" />
      <path d="M-128-138Q-96-150-66-196H66Q96-150 128-138L122-128H-122ZM-92-218Q-68-228-46-268H46Q68-228 92-218L87-209H-87ZM-60-282Q-44-292-14-336H14Q44-292 60-282L56-274H-56Z" />
      <path d="M-5-334V-356L0-382 5-356V-334Z" />
      <path className="lit" d="M-14-74V-112a14 14 0 0 1 28 0V-74ZM-50-84V-118H-34V-84ZM34-84V-118H50V-84ZM-8-180V-204H8V-180Z" />
    </g>
  )
}

function festival() {
  const strings = [
    [-20, 520, 420],
    [400, 500, 420],
    [800, 505, 420],
    [1200, 515, 430],
  ]
  return (
    <>
      <path className="far" d={hill(690, 40, 9)} />
      <g className="far">
        <Temple x={520} size={0.72} />
        <Temple x={1110} size={0.78} />
      </g>
      <g className="mid">
        <Temple x={800} size={1.06} />
        <Temple x={210} size={0.9} />
        <Temple x={1420} size={0.96} />
      </g>
      <path className="near" d={hill(846, 5, 12)} />
      {strings.map(([x, y, w], n) => (
        <g key={x}>
          <path className="line" d={`M${x} ${y}q${w / 2} 92 ${w} 0`} />
          {[0.12, 0.31, 0.5, 0.69, 0.88].map((t, i) => (
            <g key={t} className="sway" style={{ animationDelay: `${-(i + n) * 0.7}s` }}>
              <path className={i % 2 ? 'lit' : 'near'} d={`M${(x + w * t - 13).toFixed(0)} ${(y + 4 * 46 * t * (1 - t) + 4).toFixed(0)}h26l5 13-5 17h-26l-5-17Z`} />
            </g>
          ))}
        </g>
      ))}
    </>
  )
}

function valley() {
  const flags = Array.from({ length: 15 }, (_, i) => i / 14)
  return (
    <>
      <path className="glow" d="M-20 720 150 548 236 604 402 404 520 530 604 470 790 288 936 470 1010 426 1190 356 1330 512 1424 468 1620 640V900H-20Z" />
      <path className="snow" d="M402 404 460 466 424 486 398 466 366 492 330 490ZM790 288 862 378 826 412 794 384 756 424 712 404 680 396ZM1190 356 1252 426 1214 444 1184 420 1146 446 1108 390ZM150 548 190 575 158 592 128 570Z" />
      <path className="far" d={hill(690, 40, 4)} />
      <g className="far">
        {[60, 128, 330, 470, 700, 934, 1010, 1210, 1392, 1530].map((x, i) => (
          <Pine key={x} x={x} y={722 - (i % 3) * 9} size={0.7 + (i % 3) * 0.12} />
        ))}
      </g>
      <path className="mid" d={hill(766, 26, 17)} />
      <g className="mid">
        {[20, 250, 560, 640, 1090, 1290, 1470].map((x, i) => (
          <Pine key={x} x={x} y={792 + (i % 2) * 10} size={1 + (i % 3) * 0.16} />
        ))}
      </g>
      <path className="near" d={hill(842, 8, 11)} />
      <path className="line" d="M592 640q210 96 420-20" />
      {flags.map((t, i) => (
        <path key={t} className={i % 2 ? 'lit' : 'near'} d={`M${(592 + 420 * t).toFixed(0)} ${(640 - 20 * t + 4 * 53 * t * (1 - t)).toFixed(0)}h20l-1 25-19-3Z`} />
      ))}
    </>
  )
}

const drawings: Record<Place, () => ReactNode> = { street, school, market, night, festival, valley }

export const Scene = memo(function Scene({ place }: { place: Place }) {
  return (
    <svg className="scene" viewBox={`0 0 ${WIDE} ${HIGH}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {drawings[place]()}
    </svg>
  )
})
