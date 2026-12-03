import { KeyboardEvent, PointerEvent, useRef, useState } from 'react'
import { largeNudgeMs, snapMs } from './constants'
import { ClipLayout, formatTime, gapForStart } from './model'
import { GroupDuration } from './useGroupDurations'

/**
 * Props for {@link ClipBar}.
 */
export type ClipBarProps = {
  name: string
  layout: ClipLayout
  duration: GroupDuration
  pxPerSecond: number
  isSelected: boolean
  isPlaying: boolean
  onSelect: () => void
  onGapChange: (gapBeforeMs: number) => void
  /**
   * Called while dragging with the gap the bar would have if dropped now, so the timeline can draw
   * it there without touching the form. `null` cancels the drag preview.
   */
  onGapPreview: (gapBeforeMs: number | null) => void
  onRemove: () => void
}

/**
 * The draggable bar for a clip. Dragging sideways changes the clip's gap (snapping to 50ms; hold
 * Alt to move freely), which is only written to the form when the bar is let go. With the bar
 * focused, the arrow keys nudge it by 50ms (500ms with Shift).
 */
export function ClipBar(props: ClipBarProps) {
  const {
    name,
    layout,
    duration,
    pxPerSecond,
    isSelected,
    isPlaying,
    onSelect,
    onGapChange,
    onGapPreview,
    onRemove
  } = props
  const drag = useRef<{
    pointerX: number
    origin: ClipLayout
    moved: boolean
    gapBeforeMs: number | null
  } | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const left = (layout.startMs / 1000) * pxPerSecond
  const width = Math.max(10, (layout.durationMs / 1000) * pxPerSecond)

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) {
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { pointerX: e.clientX, origin: layout, moved: false, gapBeforeMs: null }
    onSelect()
  }

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (d === null) {
      return
    }
    const dx = e.clientX - d.pointerX
    if (!d.moved && Math.abs(dx) < 3) {
      return
    }
    if (!d.moved) {
      d.moved = true
      setIsDragging(true)
    }

    // Measure from where the clip was when the drag started. Moving this clip never changes where
    // its chain starts (only the clips before it do), so that layout stays valid for the drag.
    const rawStart = d.origin.startMs + (dx / pxPerSecond) * 1000
    const start = e.altKey ? Math.round(rawStart) : Math.round(rawStart / snapMs) * snapMs
    const gapBeforeMs = gapForStart(d.origin, start)
    // Snapping means most pointer moves land on the same spot; only redraw when it changes.
    if (gapBeforeMs !== d.gapBeforeMs) {
      d.gapBeforeMs = gapBeforeMs
      onGapPreview(gapBeforeMs)
    }
  }

  const onPointerUp = () => {
    const gapBeforeMs = drag.current?.gapBeforeMs ?? null
    drag.current = null
    setIsDragging(false)
    if (gapBeforeMs !== null) {
      onGapChange(gapBeforeMs)
    }
  }

  const onPointerCancel = () => {
    drag.current = null
    setIsDragging(false)
    onGapPreview(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const step = (e.shiftKey ? largeNudgeMs : snapMs) * (e.key === 'ArrowLeft' ? -1 : 1)
      onGapChange(gapForStart(layout, layout.startMs + step))
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      onRemove()
    }
  }

  const isUnknown = duration === null
  const isLoading = duration === undefined

  return (
    <button
      type="button"
      className={`
        absolute top-3 bottom-3 rounded-md px-2 text-left text-xs overflow-hidden
        whitespace-nowrap text-ellipsis touch-none select-none
        text-secondary-content shadow-[3px_3px_0_rgb(0_0_0)]
        ${isUnknown ? 'bg-secondary/40 border-2 border-dashed border-secondary' : 'bg-secondary'}
        ${isLoading ? 'skeleton' : ''}
        ${isPlaying ? 'brightness-125 ring-4 ring-accent' : ''}
        ${isSelected && !isPlaying ? 'ring-2 ring-white' : ''}
        ${isDragging ? 'cursor-grabbing opacity-90' : 'cursor-grab'}
      `}
      style={{ left, width }}
      title={`${name}\nStarts ${formatTime(layout.startMs, true)} · ${
        isUnknown ? 'length unknown' : `longest sound ${(layout.durationMs / 1000).toFixed(2)}s`
      }`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
    >
      {name}
    </button>
  )
}
