import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { extractCoverArt, imageMimeType } from '../coverArt'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ffmpegPath: string = require('ffmpeg-static')

describe('imageMimeType', () => {
  it('recognises JPEG', () => {
    expect(imageMimeType(Buffer.from('ffd8ffe000104a464946', 'hex'))).toBe('image/jpeg')
  })

  it('recognises PNG', () => {
    expect(imageMimeType(Buffer.from('89504e470d0a1a0a0000', 'hex'))).toBe('image/png')
  })

  it('recognises GIF', () => {
    expect(imageMimeType(Buffer.from('GIF89a...', 'latin1'))).toBe('image/gif')
  })

  it('recognises WebP', () => {
    expect(imageMimeType(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1'))).toBe('image/webp')
  })

  it('returns null for anything else', () => {
    expect(imageMimeType(Buffer.from('not an image'))).toBeNull()
    expect(imageMimeType(Buffer.alloc(0))).toBeNull()
  })
})

describe('extractCoverArt', () => {
  let dir: string

  // Builds a one-second silent audio file, optionally with a small solid-colour cover embedded.
  const makeAudio = (name: string, withCover: boolean, codecArgs: string[] = []) => {
    const out = join(dir, name)
    const inputs = ['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '1']
    const cover = withCover
      ? ['-f', 'lavfi', '-i', 'color=c=red:s=16x16:d=1', '-frames:v', '1']
      : []
    const maps = withCover
      ? ['-map', '0:a', '-map', '1:v', '-disposition:v', 'attached_pic', '-c:v', 'mjpeg']
      : []
    execFileSync(ffmpegPath, [
      '-hide_banner',
      '-loglevel',
      'error',
      ...inputs,
      ...cover,
      ...maps,
      ...codecArgs,
      out
    ])
    return out
  }

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'coverArt-'))
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('returns the embedded cover of an MP3 as a JPEG data URL', async () => {
    const file = makeAudio('with-cover.mp3', true, ['-id3v2_version', '3'])
    const art = await extractCoverArt(ffmpegPath, file)
    expect(art).toMatch(/^data:image\/jpeg;base64,/)
  })

  it('returns the embedded cover of a FLAC file', async () => {
    const file = makeAudio('with-cover.flac', true)
    const art = await extractCoverArt(ffmpegPath, file)
    expect(art).toMatch(/^data:image\/jpeg;base64,/)
  })

  it('returns null for a file without cover art', async () => {
    const file = makeAudio('no-cover.mp3', false)
    expect(await extractCoverArt(ffmpegPath, file)).toBeNull()
  })

  it('returns null for a missing file', async () => {
    expect(await extractCoverArt(ffmpegPath, join(dir, 'missing.mp3'))).toBeNull()
  })
})
