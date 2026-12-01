import { StyleSheet } from 'react-native'

// Where each other seat's own press-away reaches in a loadout two or more people share (player 1's covers the
// rest of the screen, theirs lying over it): seat 2's is `right` side by side, `top` face to face or with
// three people and `topRight` with four, seat 3's `bottomRight` and seat 4's `topLeft`. Edges only, never a
// width or height: PressAwayOverlay lays them over StyleSheet.absoluteFill, and with all four edges set a
// width or height keeps the left and top ones, which put a right-hand or bottom zone over somebody else's.
export const seatZones = StyleSheet.create({
  bottomRight: { bottom: 0, left: '50%', right: 0, top: '50%' },
  right: { bottom: 0, left: '50%', right: 0, top: 0 },
  top: { bottom: '50%', left: 0, right: 0, top: 0 },
  topLeft: { bottom: '50%', left: 0, right: '50%', top: 0 },
  topRight: { bottom: '50%', left: '50%', right: 0, top: 0 }
})
