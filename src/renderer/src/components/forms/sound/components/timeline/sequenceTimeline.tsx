import { useFormContext, useWatch } from 'react-hook-form'
import { CSSProperties, useCallback, useMemo, useRef, useState } from 'react'
import { produce } from 'immer'
import { GroupID } from 'src/apis/audio/types/groups'
import {
  ISoundGroup,
  SequenceElementID,
  SoundGroupSequenceElement
} from 'src/apis/audio/types/items'
import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { SequenceFormInput } from '../../types'
import {
  defaultPxPerSecond,
  headerWidthPx,
  maxPxPerSecond,
  minPxPerSecond,
  placeholderDurationMs,
  rowHeightPx,
  rulerHeightPx,
  trailingRoomMs
} from './constants'
import {
  appendClip,
  ClipList,
  fromClips,
  layoutClips,
  moveClip,
  removeClip,
  rulerStepMs,
  setGap,
  toClips
} from './model'
import { useGroupDurations } from './useGroupDurations'
import { useCtrlWheelZoom, useElementWidth } from './hooks'
import { AddGroupDialog } from './addGroupDialog'
import { ClipInspector } from './clipInspector'
import { Ruler } from './ruler'
import { TimelineRow } from './timelineRow'
import { TimelineToolbar } from './timelineToolbar'

/**
 * Shared so that a missing sequence doesn't produce a new array (and recompute everything) on
 * every render.
 */
const emptySequence: SoundGroupSequenceElement[] = []

/**
 * A clip's gap while its bar is being dragged, before it is written to the form.
 */
type DraftGap = { index: number; gapBeforeMs: number }

/**
 * A DAW-style editor for a sequence: one row per group, drawn along a shared timeline. Sequences
 * are chains, so a clip's position is the gap after the clip before it - dragging a clip changes
 * that gap, and every clip after it moves along too. Reads and writes `request.sequence` on the
 * surrounding form.
 */
export function SequenceTimeline() {
  const { control, setValue } = useFormContext<SequenceFormInput>()
  // `useWatch` re-renders only this component when the sequence changes. `watch` from the form
  // context would re-render the whole form from its root.
  const sequence = useWatch({ control, name: 'request.sequence' }) ?? emptySequence
  const list = useMemo(() => toClips(sequence), [sequence])

  // While a bar is dragged its new gap lives here, and is only written to the form on release. The
  // timeline draws `shown`, so the dragged bar and every clip chained after it still move live.
  const [draft, setDraft] = useState<DraftGap | null>(null)
  const shown = useMemo(
    () => (draft === null ? list : setGap(list, draft.index, draft.gapBeforeMs)),
    [list, draft]
  )

  const groups = useAudioStore((store) => store.groups)
  const groupIDs = useMemo(() => list.clips.map((c) => c.element.groupID), [list])
  const durations = useGroupDurations(groupIDs)

  const durationOf = useCallback(
    (id: GroupID) => durations.get(id) ?? placeholderDurationMs,
    [durations]
  )
  const { layouts, totalMs } = useMemo(
    () => layoutClips(shown.clips, durationOf, shown.trailingMs),
    [shown, durationOf]
  )

  const [pxPerSecond, setPxPerSecond] = useState(defaultPxPerSecond)
  const [selectedID, setSelectedID] = useState<SequenceElementID | null>(null)
  const [playingIDs, setPlayingIDs] = useState<Record<string, boolean>>({})
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const viewportWidth = useElementWidth(scrollRef)

  const commit = useCallback(
    (next: ClipList) => setValue('request.sequence', fromClips(next), { shouldDirty: true }),
    [setValue]
  )

  const commitGap = (index: number, gapBeforeMs: number) => {
    setDraft(null)
    if (list.clips[index]?.gapBeforeMs !== gapBeforeMs) {
      commit(setGap(list, index, gapBeforeMs))
    }
  }

  const zoomBy = useCallback((factor: number) => {
    setPxPerSecond((px) => Math.min(maxPxPerSecond, Math.max(minPxPerSecond, px * factor)))
  }, [])
  useCtrlWheelZoom(scrollRef, zoomBy)

  const setIsElementPlaying = useCallback((id: SequenceElementID, isPlaying: boolean) => {
    setPlayingIDs((prev) =>
      produce(prev, (draft) => {
        draft[id] = isPlaying
      })
    )
  }, [])

  const onAddGroup = (group: ISoundGroup) => {
    const id = `seq-${crypto.randomUUID()}` as SequenceElementID
    commit(appendClip(list, group.id, id))
    setSelectedID(id)
    // Bring the new row into view once it has rendered.
    requestAnimationFrame(() =>
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
    )
  }

  // Fill at least the visible area, plus some room past the end to drag into.
  const visibleTimelineMs = (Math.max(0, viewportWidth - headerWidthPx) / pxPerSecond) * 1000
  const contentMs = Math.max(totalMs + trailingRoomMs, visibleTimelineMs)
  const timelinePx = Math.ceil((contentMs / 1000) * pxPerSecond)
  const stepMs = rulerStepMs(pxPerSecond)
  const stepPx = (stepMs / 1000) * pxPerSecond

  const gridStyle: CSSProperties = {
    gridTemplateColumns: `${headerWidthPx}px ${timelinePx}px`,
    gridTemplateRows: `${rulerHeightPx}px repeat(${list.clips.length + 1}, ${rowHeightPx}px)`
  }

  // Dotted vertical gridlines, one per ruler step: a column of dots repeated every `stepPx`.
  const laneBackground: CSSProperties = {
    backgroundImage: 'radial-gradient(circle, rgb(255 255 255 / 0.22) 1px, transparent 1.5px)',
    backgroundSize: `${stepPx}px 8px`,
    backgroundPosition: `${-stepPx / 2}px 0`
  }

  const selectedIndex = shown.clips.findIndex((c) => c.element.id === selectedID)
  const selectedClip = shown.clips[selectedIndex]

  return (
    <div className="flex flex-col gap-2">
      <TimelineToolbar
        sequence={sequence}
        groups={groups}
        totalMs={totalMs}
        pxPerSecond={pxPerSecond}
        zoomBy={zoomBy}
        setIsElementPlaying={setIsElementPlaying}
      />

      <div
        ref={scrollRef}
        className="overflow-auto max-h-[480px] rounded-md bg-base-300 shadow-pixel-md"
      >
        {/* `w-max` sizes the grid to its columns rather than to the scroll area. Sticky cells can't
            leave their containing block, so without it the pinned headers would slide out of view
            once the timeline is scrolled further than one screen's width. */}
        <div className="grid relative w-max" style={gridStyle}>
          {/* Top-left corner, pinned in both directions. */}
          <div className="sticky top-0 left-0 z-40 bg-base-200 border-b border-r border-base-100" />

          <Ruler contentMs={contentMs} stepMs={stepMs} pxPerSecond={pxPerSecond} />

          {shown.clips.map((clip, i) => {
            const isSelected = clip.element.id === selectedID
            return (
              <TimelineRow
                key={clip.element.id}
                group={groups.find((g) => g.id === clip.element.groupID)}
                index={i}
                count={list.clips.length}
                layout={layouts[i]}
                gapBeforeMs={clip.gapBeforeMs}
                duration={durations.get(clip.element.groupID)}
                pxPerSecond={pxPerSecond}
                isSelected={isSelected}
                isPlaying={playingIDs[clip.element.id] ?? false}
                laneBackground={laneBackground}
                onSelect={() => setSelectedID(clip.element.id)}
                onGapChange={(gap) => commitGap(i, gap)}
                onGapPreview={(gap) =>
                  setDraft(gap === null ? null : { index: i, gapBeforeMs: gap })
                }
                onMove={(to) => commit(moveClip(list, i, to))}
                onRemove={() => {
                  commit(removeClip(list, i))
                  if (isSelected) {
                    setSelectedID(null)
                  }
                }}
              />
            )
          })}

          {/* The "Add" row: the button pinned on the left, empty lane on the right. */}
          <div className="sticky left-0 z-20 bg-base-200 border-r border-base-100 flex items-center justify-center">
            <AddGroupDialog onAdd={onAddGroup} />
          </div>
          <div className="relative" style={laneBackground}>
            {list.clips.length === 0 && (
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm opacity-60">
                Add a group to start the sequence.
              </span>
            )}
          </div>
        </div>
      </div>

      {selectedClip && (
        <ClipInspector
          name={groups.find((g) => g.id === selectedClip.element.groupID)?.name}
          layout={layouts[selectedIndex]}
          duration={durations.get(selectedClip.element.groupID)}
          gapBeforeMs={selectedClip.gapBeforeMs}
          onGapChange={(gap) => commitGap(selectedIndex, gap)}
        />
      )}
    </div>
  )
}
