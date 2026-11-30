import { Children, type ReactNode, useEffect, useMemo, useState } from 'react'

interface Props {
  // How many children to draw at once: what a screen shows before any scrolling
  first?: number
  // How many more at each idle moment after that
  step?: number
  children: ReactNode
}

// Runs once what's drawn so far has reached the screen and the app has a moment, and returns its cancel. The frames come first:
// on Android a screen's views are built on the main thread, a frame's work at a time, and parts handed over before it has drawn
// are built before it can, so a page drawn in idle moments alone was no sooner on screen than one drawn at once. The first frame
// is the one that builds what was just drawn, the second the one after it's shown. Then an idle moment, with no timeout: idle
// callbacks run soonest deadline first, and one would put these parts, past the screen's bottom edge, ahead of what else waits
// for one, a calendar at the top of the screen included. Safari has no idle callbacks, so there it's the frames alone.
function onShown(run: () => void): () => void {
  let idle: number | undefined
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(run)
      else run()
    })
  })
  return () => {
    cancelAnimationFrame(frame)
    if (idle !== undefined) cancelIdleCallback(idle)
  }
}

// A long page's parts (a stats screen's wells, an achievement list's rows) drawn a few at a time: the first ones with the
// screen, the rest at the idle moments after it's shown. Every part at once was a screen that took a budget phone two seconds to open,
// frozen, for rows far past its bottom edge (CardTastic's twenty games on the LG Stylo 6, 2026-11-30). The parts drawn keep
// their elements as more come, so none of them renders again. It draws no view of its own: the parts are flat siblings of
// whatever is round it, as they were. Give it a `key` that changes with what's listed (a tab, a filter), or a longer list
// taking a shorter one's place comes in all at once.
export function Staged({ first = 1, step = 1, children }: Props) {
  // Kept while the children are the same, so a step hands React the very elements it has
  const parts = useMemo(() => Children.toArray(children), [children])
  const [drawn, setDrawn] = useState(first)
  useEffect(() => {
    if (drawn >= parts.length) return
    return onShown(() => setDrawn(drawn + step))
  }, [drawn, parts.length, step])
  return <>{parts.slice(0, drawn)}</>
}
