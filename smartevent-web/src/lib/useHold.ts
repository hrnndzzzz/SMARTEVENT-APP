import { useCallback, useRef, useState } from 'react'

/* Press and hold, the way the Flutter sign-in screen hides demo mode
   behind a long press on its heading.

   A hold rather than a tap because the target is a heading somebody may
   well click by accident, and rather than a key chord because the same
   gesture has to work on a touch screen. Pointer events cover mouse, pen
   and touch in one listener.

   Returns props to spread onto the element. The element keeps whatever it
   already did on click: this adds a second, slower meaning to the same
   press, it does not replace the first. */
export function useHold(onHold: () => void, ms = 600) {
  const timer = useRef<number | null>(null)
  const [holding, setHolding] = useState(false)

  const cancel = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    setHolding(false)
  }, [])

  const start = useCallback(() => {
    if (timer.current !== null) return
    setHolding(true)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setHolding(false)
      onHold()
    }, ms)
  }, [onHold, ms])

  return {
    holding,
    bind: {
      onPointerDown: start,
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      // A hold on a heading otherwise selects the text, and on touch it
      // raises the system callout over the thing being held.
      onContextMenu: (e: React.MouseEvent) => { e.preventDefault() },
      style: { userSelect: 'none' as const, WebkitUserSelect: 'none' as const },
    },
  }
}
