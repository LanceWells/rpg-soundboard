import { GroupID } from 'src/apis/audio/types/groups'
import {
  SequenceElementID,
  SoundGroupSequenceElement,
  SoundGroupSequenceGroup
} from 'src/apis/audio/types/items'

/**
 * One row of the timeline: a group element, plus the gap between the end of the previous clip and
 * the start of this one. A sequence is a chain, so this gap is the only timing a clip owns - moving
 * a clip changes its gap, and every clip after it moves along with it.
 */
export type Clip = {
  element: SoundGroupSequenceGroup
  /**
   * Milliseconds between the end of the previous clip (or the start of the sequence) and the start
   * of this clip. Negative values overlap the previous clip.
   */
  gapBeforeMs: number
  /**
   * The ID of the delay element that held this gap, reused when writing the sequence back so that
   * unchanged delays keep their IDs.
   */
  gapDelayID?: SequenceElementID
}

/**
 * A sequence, reshaped into timeline rows.
 */
export type ClipList = {
  clips: Clip[]
  /**
   * Any delay after the last group. It doesn't move a clip, but it does lengthen the sequence
   * (which matters for looping sequences), so it's carried through untouched.
   */
  trailingMs: number
  trailingDelayID?: SequenceElementID
}

/**
 * Where a clip lands on the timeline.
 */
export type ClipLayout = {
  /**
   * Where the clip would start with no gap: the end of the previous clip.
   */
  chainStartMs: number
  /**
   * Where the clip is drawn. Never negative - playback starts a clip scheduled before 0 at 0.
   */
  startMs: number
  durationMs: number
  endMs: number
}

/**
 * Delays coming from the form can be strings (from number inputs) as well as numbers.
 */
function delayValue(element: SoundGroupSequenceElement): number {
  if (element.type !== 'delay') {
    return 0
  }
  const value = Number(element.msToDelay)
  return Number.isFinite(value) ? value : 0
}

/**
 * Reshapes a sequence into timeline rows: one clip per group element, with the delays between
 * groups folded into each clip's gap.
 * @param sequence The sequence elements, in order.
 */
export function toClips(sequence: SoundGroupSequenceElement[]): ClipList {
  const clips: Clip[] = []
  let pendingGap = 0
  let pendingDelayID: SequenceElementID | undefined

  for (const element of sequence) {
    if (element.type === 'delay') {
      pendingGap += delayValue(element)
      pendingDelayID ??= element.id
      continue
    }

    clips.push({ element, gapBeforeMs: pendingGap, gapDelayID: pendingDelayID })
    pendingGap = 0
    pendingDelayID = undefined
  }

  return { clips, trailingMs: pendingGap, trailingDelayID: pendingDelayID }
}

/**
 * Turns timeline rows back into sequence elements: each clip becomes an (optional) delay followed
 * by its group.
 * @param list The timeline rows.
 * @param newID Creates IDs for delays that didn't exist before.
 */
export function fromClips(
  list: ClipList,
  newID: () => SequenceElementID = () => `seq-${crypto.randomUUID()}`
): SoundGroupSequenceElement[] {
  const sequence: SoundGroupSequenceElement[] = []

  for (const clip of list.clips) {
    if (clip.gapBeforeMs !== 0) {
      sequence.push({
        type: 'delay',
        id: clip.gapDelayID ?? newID(),
        msToDelay: clip.gapBeforeMs
      })
    }
    sequence.push(clip.element)
  }

  if (list.trailingMs !== 0) {
    sequence.push({
      type: 'delay',
      id: list.trailingDelayID ?? newID(),
      msToDelay: list.trailingMs
    })
  }

  return sequence
}

/**
 * Works out where each clip sits on the timeline, mirroring how `SequenceSoundContainer` schedules
 * playback: a running timer advances by each gap, the clip starts at the timer, then the timer
 * advances by the clip's length.
 * @param clips The timeline rows.
 * @param durationOf The length to draw for a group (for groups with several sounds, the longest).
 * @returns Each clip's layout, and the length of the whole sequence.
 */
export function layoutClips(
  clips: Clip[],
  durationOf: (groupID: GroupID) => number,
  trailingMs: number = 0
): { layouts: ClipLayout[]; totalMs: number } {
  let runningMs = 0
  let furthestEndMs = 0

  const layouts = clips.map((clip) => {
    const chainStartMs = runningMs
    runningMs += clip.gapBeforeMs

    const startMs = Math.max(0, runningMs)
    const durationMs = Math.max(0, durationOf(clip.element.groupID))
    runningMs += durationMs

    const endMs = startMs + durationMs
    furthestEndMs = Math.max(furthestEndMs, endMs)

    return { chainStartMs, startMs, durationMs, endMs }
  })

  return { layouts, totalMs: Math.max(furthestEndMs, runningMs + trailingMs, 0) }
}

/**
 * The gap that puts a clip at a given start time. Clips can't start before 0.
 * @param layout The clip's current layout.
 * @param startMs The desired start time.
 */
export function gapForStart(layout: ClipLayout, startMs: number): number {
  return Math.max(0, startMs) - layout.chainStartMs
}

/**
 * Returns a copy of the list with one clip's gap changed.
 */
export function setGap(list: ClipList, index: number, gapBeforeMs: number): ClipList {
  return {
    ...list,
    clips: list.clips.map((c, i) => (i === index ? { ...c, gapBeforeMs } : c))
  }
}

/**
 * Returns a copy of the list with a clip moved to a new position. Each clip keeps its own gap.
 */
export function moveClip(list: ClipList, from: number, to: number): ClipList {
  if (to < 0 || to >= list.clips.length || from === to) {
    return list
  }
  const clips = [...list.clips]
  const [moved] = clips.splice(from, 1)
  clips.splice(to, 0, moved)
  return { ...list, clips }
}

/**
 * Returns a copy of the list without the given clip (and its gap).
 */
export function removeClip(list: ClipList, index: number): ClipList {
  return { ...list, clips: list.clips.filter((_c, i) => i !== index) }
}

/**
 * Returns a copy of the list with a group added to the end, directly after the last clip.
 */
export function appendClip(list: ClipList, groupID: GroupID, id: SequenceElementID): ClipList {
  return {
    ...list,
    clips: [...list.clips, { element: { type: 'group', groupID, id }, gapBeforeMs: 0 }]
  }
}

/**
 * Picks a ruler step (in ms) so that labelled ticks are at least `minTickPx` apart.
 * @param pxPerSecond The current zoom level.
 * @param minTickPx The smallest spacing allowed between ticks.
 */
export function rulerStepMs(pxPerSecond: number, minTickPx: number = 64): number {
  const steps = [100, 250, 500, 1000, 2000, 5000, 10000, 15000, 30000, 60000, 120000, 300000]
  return steps.find((s) => (s / 1000) * pxPerSecond >= minTickPx) ?? steps[steps.length - 1]
}

/**
 * Formats a time for the ruler, e.g. `0:05`, `1:30`, or `0:02.5` for sub-second steps.
 */
export function formatTime(ms: number, showTenths: boolean = false): string {
  const totalSeconds = Math.max(0, ms) / 1000
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds - minutes * 60
  const secondsText = showTenths
    ? seconds.toFixed(1).padStart(4, '0')
    : Math.floor(seconds).toString().padStart(2, '0')
  return `${minutes}:${secondsText}`
}

/**
 * Formats a gap for display, e.g. `+0.35s` or `−1.2s`.
 */
export function formatGap(ms: number): string {
  const sign = ms < 0 ? '−' : '+'
  const seconds = Math.abs(ms) / 1000
  return `${sign}${Number(seconds.toFixed(2))}s`
}
