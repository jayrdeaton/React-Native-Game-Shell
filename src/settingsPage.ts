import { useEffect, useSyncExternalStore } from 'react'

// Whether Settings, a full page, is up, for the root stack's status bar (AppStack in
// RootLayout.tsx). The page is on the theme's surface and runs under the bar, while a pack's own bar may be styled for what the page
// covers: CardTastic's felt and AtlasTastic's space keep it light in light mode, which can't be read on a light page. A store of its
// own rather than a context, since Settings is drawn in a portal by whichever screen opened it, and the stack is above them all.
let open = 0
const listeners = new Set<() => void>()
const change = (by: 1 | -1) => {
  open += by
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const isOpen = () => open > 0

export const useSettingsPageOpen = () => useSyncExternalStore(subscribe, isOpen, isOpen)

// Counts a page as up while `shown`: from its opening, not from its fade out.
export function useSettingsPageShown(shown: boolean) {
  useEffect(() => {
    if (!shown) return undefined
    change(1)
    return () => change(-1)
  }, [shown])
}
