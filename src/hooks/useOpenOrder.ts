import { useState } from 'react'

// Which of several zones' menus opened last, for which draws on top (split-screen's ZoneElevation): given each zone's
// open menu (its popover id, or null), each open zone's place in the order they opened, 1 for the first, and 0 for a
// closed one. A zone that opens a different menu has opened again. Kept as places, not times, so the numbers stay
// small (a zIndex over 100 by each).
export function useOpenOrder(ids: readonly (string | null)[]): readonly number[] {
  const [seen, setSeen] = useState(() => ({ ids, places: places(ids.map((id, index) => (id === null ? 0 : index + 1))) }))
  if (ids.length === seen.ids.length && ids.every((id, index) => id === seen.ids[index])) return seen.places
  // Adjusted while rendering, so this render already has the new order.
  let next = Math.max(0, ...seen.places)
  const updated = places(ids.map((id, index) => (id === null ? 0 : id === seen.ids[index] ? (seen.places[index] ?? 0) : ++next)))
  setSeen({ ids, places: updated })
  return updated
}

// Each nonzero stamp's place among them, smallest first, keeping 0 for 0.
function places(stamps: readonly number[]): number[] {
  const open = stamps.filter((stamp) => stamp > 0).sort((a, b) => a - b)
  return stamps.map((stamp) => (stamp > 0 ? open.indexOf(stamp) + 1 : 0))
}
