import { execFile } from 'node:child_process'

/**
 * Identifies an image's MIME type from its leading "magic" bytes.
 * @param data The raw image bytes.
 * @returns The MIME type, or `null` if the bytes aren't a recognised image format.
 */
export function imageMimeType(data: Buffer): string | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg'
  }
  if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    return 'image/png'
  }
  if (data.length >= 6 && /^GIF8[79]a$/.test(data.toString('latin1', 0, 6))) {
    return 'image/gif'
  }
  if (
    data.length >= 12 &&
    data.toString('latin1', 0, 4) === 'RIFF' &&
    data.toString('latin1', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  if (data.length >= 2 && data[0] === 0x42 && data[1] === 0x4d) {
    return 'image/bmp'
  }
  return null
}

/**
 * Extracts the embedded cover art from an audio file, if it has any.
 *
 * Container formats store cover art in different places (ID3 `APIC` frames in MP3 and WAV, FLAC
 * `PICTURE` blocks, Vorbis `METADATA_BLOCK_PICTURE` comments in Ogg, `covr` atoms in MP4/M4A), but
 * ffmpeg exposes all of them the same way: as a video stream flagged as an "attached pic". Copying
 * that stream out without re-encoding hands back the original image bytes.
 * @param ffmpegPath Path to the ffmpeg executable.
 * @param filePath Absolute path of the audio file on disk.
 * @returns A `data:` URL for the image, or `null` if the file has no (recognisable) cover art.
 */
export function extractCoverArt(ffmpegPath: string, filePath: string): Promise<string | null> {
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    filePath,
    '-map',
    '0:v:0',
    '-c',
    'copy',
    '-frames:v',
    '1',
    '-f',
    'image2pipe',
    'pipe:1'
  ]

  return new Promise((resolve) => {
    execFile(
      ffmpegPath,
      args,
      { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 15000, windowsHide: true },
      (err, stdout, stderr) => {
        if (err) {
          // A file without any pictures is the common case, not a failure worth logging.
          if (!/matches no streams/i.test(stderr.toString())) {
            console.warn(`Could not extract cover art from ${filePath}`, stderr.toString() || err)
          }
          resolve(null)
          return
        }

        const mimeType = imageMimeType(stdout)
        resolve(mimeType ? `data:${mimeType};base64,${stdout.toString('base64')}` : null)
      }
    )
  })
}
