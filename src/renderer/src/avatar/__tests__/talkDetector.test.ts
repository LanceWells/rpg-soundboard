import { describe, it, expect } from 'vitest'
import { createTalkDetector } from '../talkDetector'

const loud = -20
const quiet = -70
const threshold = -45
const stepMs = 30

/**
 * Feeds `ms` worth of readings at `levelDb`, returning whether it was talking after each one.
 */
function feed(detector: ReturnType<typeof createTalkDetector>, levelDb: number, ms: number) {
  const results: boolean[] = []
  for (let t = 0; t < ms; t += stepMs) {
    results.push(detector.update(levelDb, threshold, stepMs))
  }
  return results
}

describe('createTalkDetector', () => {
  const options = { attackMs: 250, holdMs: 200 }

  it('ignores a click shorter than the attack time', () => {
    const detector = createTalkDetector(() => options)
    feed(detector, quiet, 300)
    expect(feed(detector, loud, 60)).not.toContain(true)
    expect(feed(detector, quiet, 300)).not.toContain(true)
  })

  it('starts talking once it has been loud for the attack time', () => {
    const detector = createTalkDetector(() => options)
    const results = feed(detector, loud, 400)
    const startedAt = results.indexOf(true) * stepMs + stepMs
    expect(startedAt).toBeGreaterThanOrEqual(250)
    expect(startedAt).toBeLessThan(250 + stepMs)
  })

  it('keeps talking through a gap shorter than the hold time', () => {
    const detector = createTalkDetector(() => options)
    feed(detector, loud, 400)
    expect(feed(detector, quiet, 150)).not.toContain(false)
    expect(feed(detector, loud, 30)).toEqual([true])
  })

  it('stops talking after the hold time of quiet', () => {
    const detector = createTalkDetector(() => options)
    feed(detector, loud, 400)
    expect(feed(detector, quiet, 300).at(-1)).toBe(false)
  })

  it('reacts immediately with no attack time', () => {
    const detector = createTalkDetector(() => ({ attackMs: 0, holdMs: 200 }))
    expect(detector.update(loud, threshold, stepMs)).toBe(true)
  })

  it('reads the options on every update, so changes apply straight away', () => {
    let current = { attackMs: 1000, holdMs: 200 }
    const detector = createTalkDetector(() => current)
    feed(detector, loud, 300)
    current = { attackMs: 100, holdMs: 200 }
    expect(detector.update(loud, threshold, stepMs)).toBe(true)
  })
})
