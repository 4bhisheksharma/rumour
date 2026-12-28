import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Group } from './group.ts'
import { clamp } from './kit/maths.ts'

/** The size of an element, kept up to date. */
function useBox() {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current!
    const measure = () => setBox({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, box] as const
}

export type Layout = NonNullable<ReturnType<typeof arrange>>

/** Fits the crowd to the board. On tall screens everyone turns a quarter, so there's always room. */
function arrange(spots: Array<[number, number]>, { width, height }: { width: number; height: number }) {
  if (!width || !height) return null
  const tall = height > width
  const [w, h] = [Math.min(width, height * 1.8), Math.min(height, width * 1.8)]
  let face = 56
  let places: Array<[number, number]> = []
  for (let round = 0; round < 4; round++) {
    const inset = face / 2 + 5
    places = spots.map(([a, b]) => {
      const [x, y] = tall ? [b, a] : [a, b]
      return [(width - w) / 2 + inset + x * (w - inset * 2), (height - h) / 2 + inset + y * (h - inset * 2)]
    })
    let near = Infinity
    for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) near = Math.min(near, Math.hypot(places[i][0] - places[j][0], places[i][1] - places[j][1]))
    face = clamp(near * 0.74, 40, Math.max(104, Math.min(w, h) * 0.24))
  }
  return { face, places }
}

/** Where everybody stands on the board, and how far left or right they sound. */
export function useLayout(group: Group) {
  const [board, box] = useBox()
  const layout = useMemo(() => arrange(group.spots, box), [group, box])
  const pan = (person: number) => (layout && box.width ? (layout.places[person][0] / box.width) * 1.5 - 0.75 : 0)
  return { board, layout, pan }
}
