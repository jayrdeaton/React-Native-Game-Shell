import { StyleSheet } from 'react-native'

import { seatZones } from '../screens/seatZones'

// Laid over absoluteFill (PressAwayOverlay), a zone's own edges have to be all that places it: a width or
// height beside four set edges leaves a right-hand or bottom zone at the top left.
it.each(Object.entries(seatZones))('%s is placed by its edges alone', (_, zone) => {
  const laid = StyleSheet.flatten([StyleSheet.absoluteFill, zone]) as Record<string, unknown>
  expect(laid.width).toBeUndefined()
  expect(laid.height).toBeUndefined()
  for (const edge of ['top', 'left', 'right', 'bottom']) expect(Object.keys(zone)).toContain(edge)
})

it("each takes its own side, leaving the bottom left to player 1's", () => {
  expect(seatZones.right.left).toBe('50%')
  expect(seatZones.top.bottom).toBe('50%')
  expect([seatZones.topRight.left, seatZones.topRight.bottom]).toEqual(['50%', '50%'])
  expect([seatZones.bottomRight.left, seatZones.bottomRight.top]).toEqual(['50%', '50%'])
  expect([seatZones.topLeft.right, seatZones.topLeft.bottom]).toEqual(['50%', '50%'])
})
