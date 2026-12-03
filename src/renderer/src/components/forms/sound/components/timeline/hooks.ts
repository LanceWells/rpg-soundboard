import { RefObject, useEffect, useLayoutEffect, useState } from 'react'

/**
 * Tracks an element's width, re-measuring when it resizes.
 */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) {
      return
    }
    setWidth(el.clientWidth)
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])

  return width
}

/**
 * Zooms with Ctrl + mouse wheel over the given element. Registered by hand because React's wheel
 * listeners are passive, so they can't stop the page from scrolling.
 */
export function useCtrlWheelZoom(
  ref: RefObject<HTMLElement | null>,
  zoomBy: (factor: number) => void
) {
  useEffect(() => {
    const el = ref.current
    if (!el) {
      return
    }
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) {
        return
      }
      e.preventDefault()
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [ref, zoomBy])
}
