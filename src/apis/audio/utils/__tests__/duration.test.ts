import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseFfmpegDuration, probeDurationMs } from '../duration'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ffmpegPath: string = require('ffmpeg-static')

describe('parseFfmpegDuration', () => {
  it('reads hours, minutes and fractional seconds', () => {
    const output = '  Duration: 01:02:03.45, start: 0.000000, bitrate: 128 kb/s'
    expect(parseFfmpegDuration(output)).toBe(3723450)
  })

  it('handles whole seconds', () => {
    expect(parseFfmpegDuration('Duration: 00:00:07, bitrate: N/A')).toBe(7000)
  })

  it('returns null when there is no duration (e.g. "N/A" or no output)', () => {
    expect(parseFfmpegDuration('  Duration: N/A, bitrate: N/A')).toBeNull()
    expect(parseFfmpegDuration('')).toBeNull()
  })
})

describe('probeDurationMs', () => {
  let dir: string

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'duration-'))
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it.each(['wav', 'mp3', 'ogg', 'flac'])('measures a %s file', async (ext) => {
    const file = join(dir, `tone.${ext}`)
    execFileSync(ffmpegPath, [
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=2.5',
      file
    ])
    const ms = await probeDurationMs(ffmpegPath, file)
    expect(ms).not.toBeNull()
    expect(Math.abs(ms! - 2500)).toBeLessThan(60)
  })

  it('returns null for a missing file', async () => {
    expect(await probeDurationMs(ffmpegPath, join(dir, 'missing.wav'))).toBeNull()
  })
})
