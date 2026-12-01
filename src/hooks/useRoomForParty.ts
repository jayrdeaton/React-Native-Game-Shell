import { useWindowDimensions } from 'react-native'

import { useAtComputer } from './useAtComputer'

// The shortest side of a window three or four people can share: every iPad's, the iPad mini's included
// (744pt), and a 10-inch Android tablet's. Four corners of a phone are too small to steer in.
export const PARTY_MIN_WINDOW = 700

// Whether three or four people fit round this screen: at a computer, or a window big enough for each to
// have a quarter of it. Follows the window, so a tablet's Split View can take the room away.
export function useRoomForParty(): boolean {
  const atComputer = useAtComputer()
  const { width, height } = useWindowDimensions()
  return atComputer || Math.min(width, height) >= PARTY_MIN_WINDOW
}
