import { describe, it, expect } from 'vitest'
import type { GroupID } from 'src/apis/audio/types/groups'
import type { SequenceElementID, SoundGroupSequenceElement } from 'src/apis/audio/types/items'
import {
  appendClip,
  formatGap,
  formatTime,
  fromClips,
  gapForStart,
  layoutClips,
  moveClip,
  removeClip,
  rulerStepMs,
  setGap,
  toClips
} from '../model'

const gid = (n: number) => `grp-${n}` as GroupID
const sid = (n: number | string) => `seq-${n}` as SequenceElementID
const group = (id: number, groupN: number): SoundGroupSequenceElement => ({
  type: 'group',
  id: sid(id),
  groupID: gid(groupN)
})
const delay = (id: number | string, ms: number | string): SoundGroupSequenceElement => ({
  type: 'delay',
  id: sid(id),
  msToDelay: ms as number
})

describe('toClips', () => {
  it('makes one clip per group, folding delays into the following clip', () => {
    const list = toClips([group(1, 1), delay(2, 350), group(3, 2), delay(4, -500), group(5, 3)])
    expect(list.clips.map((c) => [c.element.id, c.gapBeforeMs, c.gapDelayID])).toEqual([
      [sid(1), 0, undefined],
      [sid(3), 350, sid(2)],
      [sid(5), -500, sid(4)]
    ])
    expect(list.trailingMs).toBe(0)
  })

  it('sums consecutive delays and keeps the first delay ID', () => {
    const list = toClips([delay('a', 100), delay('b', 200), group(1, 1)])
    expect(list.clips[0].gapBeforeMs).toBe(300)
    expect(list.clips[0].gapDelayID).toBe(sid('a'))
  })

  it('keeps a trailing delay separately', () => {
    const list = toClips([group(1, 1), delay(2, 750)])
    expect(list.trailingMs).toBe(750)
    expect(list.trailingDelayID).toBe(sid(2))
  })

  it('reads string delays from form inputs, treating junk as 0', () => {
    const list = toClips([delay(1, '250'), group(2, 1), delay(3, 'abc'), group(4, 1)])
    expect(list.clips.map((c) => c.gapBeforeMs)).toEqual([250, 0])
  })

  it('allows the same group more than once', () => {
    const list = toClips([group(1, 7), group(2, 7), group(3, 7)])
    expect(list.clips).toHaveLength(3)
  })
})

describe('fromClips', () => {
  it('round-trips a sequence', () => {
    const sequence = [group(1, 1), delay(2, 350), group(3, 2), delay(4, -500), group(5, 3)]
    expect(fromClips(toClips(sequence))).toEqual(sequence)
  })

  it('drops zero gaps and gives new gaps fresh IDs', () => {
    let n = 0
    const newID = () => sid(`new-${++n}`)
    const list = setGap(setGap(toClips([group(1, 1), delay(2, 100), group(3, 2)]), 1, 0), 0, 40)
    expect(fromClips(list, newID)).toEqual([delay('new-1', 40), group(1, 1), group(3, 2)])
  })

  it('writes the trailing delay back', () => {
    const sequence = [group(1, 1), delay(2, 750)]
    expect(fromClips(toClips(sequence))).toEqual(sequence)
  })
})

describe('layoutClips', () => {
  const durations: Record<string, number> = { [gid(1)]: 1000, [gid(2)]: 2000, [gid(3)]: 500 }
  const durationOf = (g: GroupID) => durations[g]

  it('chains clips end to start', () => {
    const { layouts, totalMs } = layoutClips(toClips([group(1, 1), group(2, 2)]).clips, durationOf)
    expect(layouts.map((l) => [l.startMs, l.endMs])).toEqual([
      [0, 1000],
      [1000, 3000]
    ])
    expect(totalMs).toBe(3000)
  })

  it('applies positive and negative gaps', () => {
    const { layouts } = layoutClips(
      toClips([group(1, 1), delay(2, 500), group(3, 2), delay(4, -1500), group(5, 3)]).clips,
      durationOf
    )
    expect(layouts.map((l) => [l.chainStartMs, l.startMs, l.endMs])).toEqual([
      [0, 0, 1000],
      [1000, 1500, 3500],
      [3500, 2000, 2500]
    ])
  })

  it('draws a clip scheduled before 0 at 0, like playback does', () => {
    const { layouts } = layoutClips(
      toClips([delay(1, -800), group(2, 1), group(3, 3)]).clips,
      durationOf
    )
    // Playback's running timer stays unclamped: the second clip starts at -800 + 1000 = 200.
    expect(layouts.map((l) => l.startMs)).toEqual([0, 200])
  })

  it('counts the trailing delay in the total length', () => {
    const list = toClips([group(1, 1), delay(2, 750)])
    expect(layoutClips(list.clips, durationOf, list.trailingMs).totalMs).toBe(1750)
  })

  it('returns a zero total for an empty sequence', () => {
    expect(layoutClips([], durationOf).totalMs).toBe(0)
  })
})

describe('gapForStart', () => {
  it('measures the gap from the end of the previous clip', () => {
    const layout = { chainStartMs: 1000, startMs: 1000, durationMs: 500, endMs: 1500 }
    expect(gapForStart(layout, 1250)).toBe(250)
    expect(gapForStart(layout, 600)).toBe(-400)
  })

  it('never puts a clip before 0', () => {
    const layout = { chainStartMs: 1000, startMs: 1000, durationMs: 500, endMs: 1500 }
    expect(gapForStart(layout, -300)).toBe(-1000)
  })
})

describe('list edits', () => {
  const list = toClips([group(1, 1), delay(2, 100), group(3, 2), group(4, 3)])

  it('moves a clip, keeping each clip’s gap', () => {
    const moved = moveClip(list, 1, 0)
    expect(moved.clips.map((c) => [c.element.id, c.gapBeforeMs])).toEqual([
      [sid(3), 100],
      [sid(1), 0],
      [sid(4), 0]
    ])
  })

  it('ignores moves past either end', () => {
    expect(moveClip(list, 0, -1)).toBe(list)
    expect(moveClip(list, 2, 3)).toBe(list)
  })

  it('removes a clip with its gap', () => {
    expect(removeClip(list, 1).clips.map((c) => c.element.id)).toEqual([sid(1), sid(4)])
  })

  it('appends a clip with no gap', () => {
    const appended = appendClip(list, gid(9), sid(9))
    expect(appended.clips.at(-1)).toEqual({
      element: { type: 'group', groupID: gid(9), id: sid(9) },
      gapBeforeMs: 0
    })
  })
})

describe('formatting', () => {
  it('picks a ruler step that keeps ticks apart', () => {
    expect(rulerStepMs(100)).toBe(1000)
    expect(rulerStepMs(20)).toBe(5000)
    expect(rulerStepMs(400)).toBe(250)
  })

  it('formats ruler times', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(65000)).toBe('1:05')
    expect(formatTime(2500, true)).toBe('0:02.5')
  })

  it('formats gaps with a sign', () => {
    expect(formatGap(350)).toBe('+0.35s')
    expect(formatGap(-1200)).toBe('−1.2s')
  })
})
