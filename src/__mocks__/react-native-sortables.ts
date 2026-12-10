import { createElement, type ReactNode } from 'react'
import { View } from 'react-native'

// The drag itself is the library's own to test. Here Sortable.Flex is a plain View carrying every prop it was given
// (so a test reads `sortEnabled`, `itemEntering` and the rest straight off it) around its children in order, and a
// test fires a drop with `fireEvent(flex, 'dragEnd', { order })`, `order` taking the children's data in their order
// and handing it back reordered, as the library's does. A Handle is a View carrying its `mode`.
const Flex = ({ children, ...props }: { children?: ReactNode }) => createElement(View, { testID: 'sortable-flex', ...props }, children)
const Handle = ({ children, mode = 'draggable', style }: { children?: ReactNode; mode?: string; style?: unknown }) => createElement(View, { mode, style, testID: 'sortable-handle' } as object, children)

export default { Flex, Handle }
