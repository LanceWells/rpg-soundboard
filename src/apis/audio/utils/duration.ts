import { execFile } from 'node:child_process'

/**
 * Pulls the `Duration: HH:MM:SS.xx` value out of ffmpeg's stream summary.
 * @param ffmpegOutput What ffmpeg printed to stderr for `ffmpeg -i <file>`.
 * @returns The duration in milliseconds, or `null` if ffmpeg didn't report one.
 */
export function parseFfmpegDuration(ffmpegOutput: string): number | null {
  const match = ffmpegOutput.match(/Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/)
  if (!match) {
    return null
  }

  const [, hours, minutes, seconds] = match
  return Math.round((Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)) * 1000)
}

/**
 * Reads an audio file's duration from its headers using ffmpeg, without decoding the audio.
 * @param ffmpegPath Path to the ffmpeg executable.
 * @param filePath Absolute path of the audio file on disk.
 * @returns The duration in milliseconds, or `null` if it couldn't be determined.
 */
export function probeDurationMs(ffmpegPath: string, filePath: string): Promise<number | null> {
  return new Promise((resolve) => {
    // With no output file ffmpeg prints the stream summary and exits with an error code, which is
    // expected here - the summary on stderr is all we want.
    execFile(
      ffmpegPath,
      ['-hide_banner', '-i', filePath],
      { timeout: 15000, windowsHide: true },
      (_err, _stdout, stderr) => {
        resolve(parseFfmpegDuration(stderr))
      }
    )
  })
}
