import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdtemp, writeFile, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { parseRange, serveFile } from '../serveFile'

describe('parseRange', () => {
  it('returns undefined when there is no header', () => {
    expect(parseRange(undefined, 100)).toBeUndefined()
    expect(parseRange(null, 100)).toBeUndefined()
  })

  it('returns undefined for unsupported or malformed headers', () => {
    expect(parseRange('bytes=0-1,5-6', 100)).toBeUndefined()
    expect(parseRange('items=0-1', 100)).toBeUndefined()
    expect(parseRange('bytes=-', 100)).toBeUndefined()
  })

  it('parses a closed range', () => {
    expect(parseRange('bytes=0-9', 100)).toEqual({ start: 0, end: 9 })
  })

  it('parses an open-ended range', () => {
    expect(parseRange('bytes=90-', 100)).toEqual({ start: 90, end: 99 })
  })

  it('parses a suffix range', () => {
    expect(parseRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 })
    expect(parseRange('bytes=-500', 100)).toEqual({ start: 0, end: 99 })
  })

  it('clamps the end to the file size', () => {
    expect(parseRange('bytes=50-500', 100)).toEqual({ start: 50, end: 99 })
  })

  it('reports ranges outside the file as unsatisfiable', () => {
    expect(parseRange('bytes=100-', 100)).toBe('unsatisfiable')
    expect(parseRange('bytes=10-5', 100)).toBe('unsatisfiable')
  })
})

describe('serveFile', () => {
  let dir: string
  let filePath: string
  const content = Buffer.from('0123456789')

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'serveFile-'))
    filePath = join(dir, '1.wav')
    await writeFile(filePath, content)
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('serves the whole file with Content-Length when no range is requested', async () => {
    const res = await serveFile(filePath)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-length')).toBe('10')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('content-type')).toBe('audio/wav')
    expect(await res.text()).toBe('0123456789')
  })

  it('serves a partial response for a range request', async () => {
    const res = await serveFile(filePath, 'bytes=2-5')
    expect(res.status).toBe(206)
    expect(res.headers.get('content-length')).toBe('4')
    expect(res.headers.get('content-range')).toBe('bytes 2-5/10')
    expect(await res.text()).toBe('2345')
  })

  it('returns 416 for an unsatisfiable range', async () => {
    const res = await serveFile(filePath, 'bytes=20-')
    expect(res.status).toBe(416)
    expect(res.headers.get('content-range')).toBe('bytes */10')
  })

  it('returns 404 for a missing file', async () => {
    const res = await serveFile(join(dir, 'missing.wav'))
    expect(res.status).toBe(404)
  })
})
