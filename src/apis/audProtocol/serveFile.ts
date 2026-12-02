import { createReadStream } from 'fs'
import { stat } from 'fs/promises'
import { extname } from 'path'
import { Readable } from 'stream'

const mimeTypes: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.mpeg': 'audio/mpeg',
  '.opus': 'audio/ogg',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.wav': 'audio/wav',
  '.aac': 'audio/aac',
  '.caf': 'audio/x-caf',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.weba': 'audio/webm',
  '.webm': 'audio/webm',
  '.flac': 'audio/flac'
}

/**
 * An inclusive byte range within a file.
 */
export type ByteRange = { start: number; end: number }

/**
 * Parses a single-range HTTP `Range` header (e.g. `bytes=0-99`, `bytes=100-`, `bytes=-500`).
 * @param header The raw `Range` header value, if any.
 * @param size The total size of the file in bytes.
 * @returns The requested range, `undefined` if no (or an unsupported) range was requested, or
 * `'unsatisfiable'` if the range lies outside the file.
 */
export function parseRange(
  header: string | null | undefined,
  size: number
): ByteRange | 'unsatisfiable' | undefined {
  const match = header?.trim().match(/^bytes=(\d*)-(\d*)$/)
  if (!match) {
    return undefined
  }

  const [, startStr, endStr] = match
  if (startStr === '' && endStr === '') {
    return undefined
  }

  let start: number
  let end: number
  if (startStr === '') {
    // Suffix range: the last N bytes.
    start = Math.max(0, size - Number(endStr))
    end = size - 1
  } else {
    start = Number(startStr)
    end = endStr === '' ? size - 1 : Math.min(Number(endStr), size - 1)
  }

  if (start >= size || start > end) {
    return 'unsatisfiable'
  }

  return { start, end }
}

/**
 * Serves a file from disk as a `Response`, honouring `Range` requests and always reporting
 * `Content-Length`. Chromium needs both to know a media file's length up front: without them an
 * `<audio>` element reports `duration === Infinity` until it has played the file through, which
 * breaks anything that schedules playback by duration (e.g. sequences).
 * @param filePath Absolute path of the file to serve.
 * @param rangeHeader The request's `Range` header, if any.
 */
export async function serveFile(filePath: string, rangeHeader?: string | null): Promise<Response> {
  let size: number
  try {
    size = (await stat(filePath)).size
  } catch {
    return new Response(null, { status: 404 })
  }

  const headers: Record<string, string> = {
    'Accept-Ranges': 'bytes',
    'Content-Type': mimeTypes[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
  }

  const range = parseRange(rangeHeader, size)
  if (range === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: { ...headers, 'Content-Range': `bytes */${size}` }
    })
  }

  const { start, end } = range ?? { start: 0, end: size - 1 }
  headers['Content-Length'] = String(size === 0 ? 0 : end - start + 1)
  if (range) {
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`
  }

  const body =
    size === 0
      ? null
      : (Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream<Uint8Array>)

  return new Response(body, { status: range ? 206 : 200, headers })
}
