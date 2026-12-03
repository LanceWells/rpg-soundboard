import { formatTime } from './model'

/**
 * Props for {@link Ruler}.
 */
export type RulerProps = {
  /**
   * How much time the timeline spans.
   */
  contentMs: number
  /**
   * The time between labelled ticks.
   */
  stepMs: number
  pxPerSecond: number
}

/**
 * The time ruler along the top of the timeline, pinned while scrolling down.
 */
export function Ruler(props: RulerProps) {
  const { contentMs, stepMs, pxPerSecond } = props
  const tickCount = Math.floor(contentMs / stepMs) + 1
  const showTenths = stepMs < 1000

  return (
    <div className="sticky top-0 z-30 bg-base-200 border-b border-base-100 overflow-hidden">
      {Array.from({ length: tickCount }, (_v, i) => {
        const ms = i * stepMs
        return (
          <div
            key={ms}
            className="absolute top-0 bottom-0 border-l border-white/30 pl-1 text-xs leading-[36px] select-none"
            style={{ left: (ms / 1000) * pxPerSecond }}
          >
            {formatTime(ms, showTenths)}
          </div>
        )
      })}
    </div>
  )
}
