import { useIsFocused } from 'expo-router'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { HEADER_BOTTOM } from '../toastFrame'

interface ToastHeaderValue {
  // Where the header of the screen in front ends, in points below the window's top inset.
  bottom: number
  set: (id: number, bottom: number | null) => void
}

const ToastHeaderContext = createContext<ToastHeaderValue>({ bottom: HEADER_BOTTOM, set: () => undefined })

let nextId = 1

// Every screen's header that runs past the corner buttons' line, for the toasts to sit under. The newest one set wins:
// it's the screen that came in front last.
export function ToastHeaderProvider({ children }: { children: ReactNode }) {
  const [headers, setHeaders] = useState<readonly { id: number; bottom: number }[]>([])
  const set = useCallback((id: number, bottom: number | null) => {
    setHeaders((prev) => {
      const rest = prev.filter((header) => header.id !== id)
      return bottom === null ? rest : [...rest, { id, bottom }]
    })
  }, [])
  const bottom = headers.length > 0 ? headers[headers.length - 1].bottom : HEADER_BOTTOM
  const value = useMemo(() => ({ bottom, set }), [bottom, set])
  return <ToastHeaderContext.Provider value={value}>{children}</ToastHeaderContext.Provider>
}

/** While this screen is in front, its toasts sit under its header: `bottom` points below the window's top inset (the
 * bottom of a title row, a prompt, a result line, measured from a view laid out under the inset). Null or undefined
 * leaves them under the corner buttons' line (`HEADER_BOTTOM`), as on a screen that says nothing. */
export function useToastHeader(bottom: number | null | undefined): void {
  const { set } = useContext(ToastHeaderContext)
  const focused = useIsFocused()
  const [id] = useState(() => nextId++)
  useEffect(() => {
    if (!focused || bottom == null) return undefined
    set(id, bottom)
    return () => set(id, null)
  }, [focused, bottom, id, set])
}

/** Where the header of the screen in front ends, in points below the window's top inset: for a pack's own Toaster,
 * `toastStackFrame(width, insets, useToastHeaderBottom())`. */
export function useToastHeaderBottom(): number {
  return useContext(ToastHeaderContext).bottom
}
