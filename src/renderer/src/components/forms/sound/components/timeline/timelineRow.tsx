import { CSSProperties, MouseEvent } from 'react'
import { ISoundGroup } from 'src/apis/audio/types/items'
import { DeleteIcon } from '@renderer/assets/icons'
import { ClipBar } from './clipBar'
import { GapMarker } from './gapMarker'
import { ClipLayout } from './model'
import { SmallGroupIcon } from './smallGroupIcon'
import { GroupDuration } from './useGroupDurations'

/**
 * Props for {@link TimelineRow}.
 */
export type TimelineRowProps = {
  group: ISoundGroup | undefined
  index: number
  count: number
  layout: ClipLayout
  gapBeforeMs: number
  duration: GroupDuration
  pxPerSecond: number
  isSelected: boolean
  isPlaying: boolean
  /**
   * The gridline pattern shared by every lane.
   */
  laneBackground: CSSProperties
  onSelect: () => void
  onGapChange: (gapBeforeMs: number) => void
  onGapPreview: (gapBeforeMs: number | null) => void
  onMove: (to: number) => void
  onRemove: () => void
}

/**
 * One row of the timeline: the group's header (pinned on the left) and its lane with the clip bar.
 * Renders two grid cells, so it must be placed directly inside the timeline's grid.
 */
export function TimelineRow(props: TimelineRowProps) {
  const {
    group,
    index,
    count,
    layout,
    gapBeforeMs,
    duration,
    pxPerSecond,
    isSelected,
    isPlaying,
    laneBackground,
    onSelect,
    onGapChange,
    onGapPreview,
    onMove,
    onRemove
  } = props

  const name = group?.name ?? 'Missing group'
  const msToPx = (ms: number) => (ms / 1000) * pxPerSecond

  // The header must stay opaque: clip bars scroll underneath it. A translucent tint (such as
  // `bg-secondary/25`) would let them show through, so the playing tint is mixed into the base
  // colour instead.
  const headerBackground = isPlaying
    ? 'bg-[color-mix(in_oklab,var(--color-secondary)_25%,var(--color-base-200))]'
    : isSelected
      ? 'bg-base-100'
      : 'bg-base-200'

  const withoutSelecting = (action: () => void) => (e: MouseEvent) => {
    e.stopPropagation()
    action()
  }

  return (
    <>
      <div
        className={`
          sticky left-0 z-20 border-r border-b border-dashed border-white/10
          flex items-center gap-2 px-2 transition-colors
          ${headerBackground}
          ${isSelected ? 'shadow-[inset_4px_0_0_var(--color-secondary)]' : ''}
        `}
        onClick={onSelect}
      >
        <SmallGroupIcon group={group} />
        <span
          className="flex-1 min-w-0 text-sm leading-tight line-clamp-2 break-words"
          title={name}
        >
          {name}
        </span>
        <div className="flex flex-col">
          <button
            type="button"
            className="btn btn-ghost btn-xs btn-square"
            disabled={index === 0}
            onClick={withoutSelecting(() => onMove(index - 1))}
            title="Move up"
          >
            ▲
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs btn-square"
            disabled={index === count - 1}
            onClick={withoutSelecting(() => onMove(index + 1))}
            title="Move down"
          >
            ▼
          </button>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-xs btn-square text-error"
          onClick={withoutSelecting(onRemove)}
          title={`Remove ${name}`}
        >
          <DeleteIcon className="w-4 h-4" />
        </button>
      </div>

      <div
        className={`relative border-b border-dashed border-white/10 ${isPlaying ? 'bg-secondary/10' : ''}`}
        style={laneBackground}
      >
        <GapMarker layout={layout} gapBeforeMs={gapBeforeMs} msToPx={msToPx} />
        <ClipBar
          name={name}
          layout={layout}
          duration={duration}
          pxPerSecond={pxPerSecond}
          isSelected={isSelected}
          isPlaying={isPlaying}
          onSelect={onSelect}
          onGapChange={onGapChange}
          onGapPreview={onGapPreview}
          onRemove={onRemove}
        />
      </div>
    </>
  )
}
