import {
  ISoundGroup,
  SequenceElementID,
  SoundGroupSequenceElement
} from 'src/apis/audio/types/items'
import { maxPxPerSecond, minPxPerSecond, zoomStep } from './constants'
import { formatTime } from './model'
import { SequencePreviewButton } from './sequencePreviewButton'

/**
 * Props for {@link TimelineToolbar}.
 */
export type TimelineToolbarProps = {
  sequence: SoundGroupSequenceElement[]
  groups: ISoundGroup[]
  totalMs: number
  pxPerSecond: number
  zoomBy: (factor: number) => void
  setIsElementPlaying: (id: SequenceElementID, isPlaying: boolean) => void
}

/**
 * The controls above the timeline: preview, zoom, and the sequence's length.
 */
export function TimelineToolbar(props: TimelineToolbarProps) {
  const { sequence, groups, totalMs, pxPerSecond, zoomBy, setIsElementPlaying } = props

  return (
    <div className="flex flex-row flex-wrap items-center gap-2">
      <SequencePreviewButton
        sequence={sequence}
        groups={groups}
        setIsElementPlaying={setIsElementPlaying}
      />
      <div className="join">
        <button
          type="button"
          className="btn btn-sm join-item"
          onClick={() => zoomBy(1 / zoomStep)}
          disabled={pxPerSecond <= minPxPerSecond}
          title="Zoom out (Ctrl + scroll)"
        >
          −
        </button>
        <span className="btn btn-sm join-item pointer-events-none">Zoom</span>
        <button
          type="button"
          className="btn btn-sm join-item"
          onClick={() => zoomBy(zoomStep)}
          disabled={pxPerSecond >= maxPxPerSecond}
          title="Zoom in (Ctrl + scroll)"
        >
          +
        </button>
      </div>
      <span className="text-sm opacity-80">Length ≈ {formatTime(totalMs, true)}</span>
      <span className="text-xs opacity-60 ml-auto">
        Each sound starts when the one above it ends. Drag a bar to add a gap or an overlap.
      </span>
    </div>
  )
}
