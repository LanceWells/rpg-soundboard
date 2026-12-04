import { describe, it, expect } from 'vitest'
import type { Character } from 'src/apis/avatars/types'
import {
  AvatarServerOrigin,
  characterImageUrls,
  frameFor,
  isTalkingFrame,
  slotForFrame
} from '../frames'

describe('frameFor', () => {
  it('combines talking and blinking', () => {
    expect(frameFor(false, false)).toBe('closed')
    expect(frameFor(true, false)).toBe('open')
    expect(frameFor(false, true)).toBe('closedBlink')
    expect(frameFor(true, true)).toBe('openBlink')
  })
})

describe('slotForFrame', () => {
  const all = { closed: 'c', open: 'o', closedBlink: 'cb', openBlink: 'ob' }

  it('uses the matching image when there is one', () => {
    expect(slotForFrame(all, 'closed')).toBe('closed')
    expect(slotForFrame(all, 'openBlink')).toBe('openBlink')
  })

  it('falls back to the same mouth without a blink', () => {
    const noBlinks = { closed: 'c', open: 'o' }
    expect(slotForFrame(noBlinks, 'closedBlink')).toBe('closed')
    expect(slotForFrame(noBlinks, 'openBlink')).toBe('open')
  })

  it('shows the closed mouth while talking if there is no open one', () => {
    expect(slotForFrame({ closed: 'c' }, 'open')).toBe('closed')
    expect(slotForFrame({ closed: 'c', closedBlink: 'cb' }, 'openBlink')).toBe('closedBlink')
  })

  it('shows whatever image there is, rather than nothing', () => {
    for (const frame of ['closed', 'open', 'closedBlink', 'openBlink'] as const) {
      expect(slotForFrame({ closedBlink: 'cb' }, frame)).toBe('closedBlink')
      expect(slotForFrame({ openBlink: 'ob' }, frame)).toBe('openBlink')
    }
  })

  it('returns nothing for a character with no images', () => {
    expect(slotForFrame({}, 'closed')).toBeUndefined()
  })
})

describe('characterImageUrls', () => {
  it('points at the avatar server', () => {
    const character: Character = { id: 'chr-1', name: 'Goblin', images: { open: 'open-1.png' } }
    expect(characterImageUrls(character)).toEqual({
      open: `${AvatarServerOrigin}/avatar-images/chr-1/open-1.png`
    })
  })
})

describe('isTalkingFrame', () => {
  it('is true for the mouth-open frames, blinking or not', () => {
    expect(isTalkingFrame('open')).toBe(true)
    expect(isTalkingFrame('openBlink')).toBe(true)
    expect(isTalkingFrame('closed')).toBe(false)
    expect(isTalkingFrame('closedBlink')).toBe(false)
  })
})
