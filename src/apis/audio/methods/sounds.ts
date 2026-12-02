import path from 'node:path'
import { SupportedFileTypes } from '../supportedFileTypes'
import { AudProtocolPrefix } from '../../audProtocol/aud'
import ffmpeg from 'fluent-ffmpeg'
import { Stream } from 'node:stream'
import { ISounds } from '../types/sounds'
import { SettingsConfig } from '../../settings/config'
import { stat } from 'node:fs/promises'
import { extractCoverArt } from '../utils/coverArt'

const ffmpegPath = require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked')
ffmpeg.setFfmpegPath(ffmpegPath)

/**
 * Extracted cover art, keyed by file path, modified time and size so that a replaced file isn't
 * served stale art. Entries are evicted oldest-first once the cache is full.
 */
const coverArtCache = new Map<string, string | null>()
const maxCoverArtCacheEntries = 100

export const SoundsAudioAPI: ISounds = {
  /**
   * @inheritdoc
   */
  Preview: async function (request) {
    const appDataDir = SettingsConfig.Config.audioStorageFolder
    const actualPath = request.effect.path.startsWith(AudProtocolPrefix)
      ? request.effect.path.replace(`${AudProtocolPrefix}://`, appDataDir + '/')
      : request.effect.path

    const srcFilePath = path.parse(actualPath)
    const formattedPath = path.format(srcFilePath).replaceAll('/', '\\')
    const s = new Stream.PassThrough()

    ffmpeg(formattedPath)
      .audioCodec('libvorbis')
      .format('ogg')
      .duration(30)
      .output(s, { end: true })
      .on('error', (err) => {
        console.error(err)
      })
      .run()

    const buffers: number[] = []

    s.on('data', function (buf: number | number[]) {
      // is array didn't seem to be working.
      if ((buf as unknown[])[0] !== undefined) {
        buffers.push(...(buf as number[]))
      }
      buffers.push(buf as number)
    })

    await new Promise<void>((resolve) => {
      s.addListener('end', function () {
        resolve()
      })
    })

    const data = `data:audio/ogg;base64,${Buffer.from(buffers).toString('base64')}`
    const useHtml5 = false

    return {
      format: srcFilePath.ext as SupportedFileTypes,
      soundB64: data,
      volume: request.effect.volume,
      useHtml5
    }
  },
  /**
   * @inheritdoc
   */
  GetCoverArt: async function (request) {
    // Re-read the storage folder from disk: this process's copy of the settings can go stale when
    // the folder is changed from the Settings page (see the `aud://` protocol handler).
    const filePath = request.path.startsWith(`${AudProtocolPrefix}://`)
      ? path.join(
          SettingsConfig.reloadFromDisk().audioStorageFolder,
          request.path.slice(`${AudProtocolPrefix}://`.length)
        )
      : request.path

    let cacheKey: string
    try {
      const { mtimeMs, size } = await stat(filePath)
      cacheKey = `${filePath}|${mtimeMs}|${size}`
    } catch {
      return { coverArt: null }
    }

    if (coverArtCache.has(cacheKey)) {
      return { coverArt: coverArtCache.get(cacheKey)! }
    }

    const coverArt = await extractCoverArt(ffmpegPath, filePath)

    if (coverArtCache.size >= maxCoverArtCacheEntries) {
      coverArtCache.delete(coverArtCache.keys().next().value!)
    }
    coverArtCache.set(cacheKey, coverArt)

    return { coverArt }
  }
}
