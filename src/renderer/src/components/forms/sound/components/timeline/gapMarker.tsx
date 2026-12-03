import { ClipLayout, formatGap } from './model'

/**
 * Props for {@link GapMarker}.
 */
export type GapMarkerProps = {
  layout: ClipLayout
  gapBeforeMs: number
  msToPx: (ms: number) => number
}

/**
 * Shows the gap between the previous clip's end and this clip's start: a dashed lead-in for a
 * pause, or a striped band for an overlap.
 */
export function GapMarker(props: GapMarkerProps) {
  const { layout, gapBeforeMs, msToPx } = props
  if (gapBeforeMs === 0) {
    return null
  }

  const from = Math.min(layout.chainStartMs, layout.startMs)
  const to = Math.max(layout.chainStartMs, layout.startMs)
  const left = msToPx(from)
  const width = Math.max(1, msToPx(to - from))

  if (layout.startMs < layout.chainStartMs) {
    // An overlap lies under the start of this clip's bar, so draw it on top as a striped band.
    return (
      <div
        className="absolute top-0 bottom-0 z-10 pointer-events-none border-x-2 border-warning/70"
        style={{
          left,
          width,
          backgroundImage:
            'repeating-linear-gradient(135deg, rgb(0 0 0 / 0.35) 0 4px, transparent 4px 8px)'
        }}
      >
        <span className="absolute top-0 left-1 text-[10px] leading-3 text-warning whitespace-nowrap">
          {formatGap(gapBeforeMs)} overlap
        </span>
      </div>
    )
  }

  return (
    <div
      className="absolute top-1/2 border-t-2 border-dashed border-white/40 pointer-events-none"
      style={{ left, width }}
    >
      <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] opacity-70 whitespace-nowrap">
        {formatGap(gapBeforeMs)}
      </span>
    </div>
  )
}
