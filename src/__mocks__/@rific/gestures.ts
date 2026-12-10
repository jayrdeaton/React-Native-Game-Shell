import { createElement, type ReactNode, type Ref, useImperativeHandle } from 'react'
import { View } from 'react-native'

// The gesture itself is @rific/gestures' own tests'. Here SwipeToDismiss is its stationary wrapper, a View carrying
// `onDismiss` so a test can fire the swipe completing (`fireEvent(seat, 'dismiss')`; no `onDismiss` means no swipe),
// and `restore()` is noted by the wrapper's testID.
export const restoredSwipes: string[] = []

export function SwipeToDismiss({ children, onDismiss, ref, style, testID }: { children?: ReactNode; onDismiss?: () => void; ref?: Ref<{ restore: () => void }>; style?: unknown; testID?: string }) {
  useImperativeHandle(ref, () => ({ restore: () => restoredSwipes.push(testID ?? '') }), [testID])
  return createElement(View, { onDismiss, style, testID } as object, children)
}
