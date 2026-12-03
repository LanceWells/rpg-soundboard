import { useEffect, useState } from 'react'
import { snapMs } from './constants'
import { ClipLayout, formatTime } from './model'
import { GroupDuration } from './useGroupDurations'

/**
 * Props for {@link ClipInspector}.
 */
export type ClipInspectorProps = {
  name: string | undefined
  layout: ClipLayout
  duration: GroupDuration
  gapBeforeMs: number
  onGapChange: (gapBeforeMs: number) => void
}

/**
 * Details and precise controls for the selected clip, shown under the timeline.
 */
export function ClipInspector(props: ClipInspectorProps) {
  const { name, layout, duration, gapBeforeMs, onGapChange } = props
  const [draft, setDraft] = useState(String(gapBeforeMs))

  // Keep the field in step with drags and nudges.
  useEffect(() => setDraft(String(gapBeforeMs)), [gapBeforeMs])

  const apply = (text: string) => {
    const value = Number.parseInt(text, 10)
    if (Number.isFinite(value)) {
      // Never let the clip start before 0.
      onGapChange(Math.max(value, -layout.chainStartMs))
    }
  }

  return (
    <div className="flex flex-row flex-wrap items-end gap-4 bg-base-200 rounded-md p-3 text-sm">
      <div className="flex flex-col">
        <span className="opacity-60 text-xs">Selected</span>
        <span>{name ?? 'Missing group'}</span>
      </div>
      <div className="flex flex-col">
        <span className="opacity-60 text-xs">Starts at</span>
        <span>{formatTime(layout.startMs, true)}</span>
      </div>
      <div className="flex flex-col">
        <span className="opacity-60 text-xs">Longest sound</span>
        <span>
          {duration === undefined
            ? '…'
            : duration === null
              ? 'unknown'
              : `${(duration / 1000).toFixed(2)}s`}
        </span>
      </div>
      <label className="flex flex-col">
        <span className="opacity-60 text-xs" title="Negative values overlap the previous sound">
          Gap before (ms)
        </span>
        <input
          type="number"
          step={snapMs}
          className="input input-sm w-36"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            apply(e.target.value)
          }}
        />
      </label>
    </div>
  )
}
