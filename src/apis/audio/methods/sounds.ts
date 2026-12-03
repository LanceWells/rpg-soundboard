import path from 'node:path'
import { SupportedFileTypes } from '../supportedFileTypes'
import { AudProtocolPrefix } from '../../audProtocol/aud'
import ffmpeg from 'fluent-ffmpeg'
import { Stream } from 'node:stream'
import { ISounds } from '../types/sounds'
import { SettingsConfig } from '../../settings/config'
import { stat } from 'node:fs/promises'
import { extractCoverArt } from '../utils/coverArt'
import { probeDurationMs } from '../utils/duration'

const ffmpegPath = require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked')
ffmpeg.setFfmpegPath(ffmpegPath)

/**
 * Extracted cover art, keyed by file path, modified time and size so that a replaced file isn't
 * served stale art. Entries are evicted oldest-first once the cache is full.
 */
const coverArtCache = new Map<string, string | null>()
const maxCoverArtCacheEntries = 100

/**
 * Probed durations, keyed the same way as {@link coverArtCache}. Entries are tiny, so the cache
 * can afford to hold far more of them.
 */
const durationCache = new Map<string, number | null>()
const maxDurationCacheEntries = 5000

/**
 * Resolves an `aud://` path (or an absolute path, returned as-is) to a path on disk.
 */
function resolveSoundPath(soundPath: string): string {
  // Re-read the storage folder from disk: this process's copy of the settings can go stale when
  // the folder is changed from the Settings page (see the `aud://` protocol handler).
  return soundPath.startsWith(`${AudProtocolPrefix}://`)
    ? path.join(
        SettingsConfig.reloadFromDisk().audioStorageFolder,
        soundPath.slice(`${AudProtocolPrefix}://`.length)
      )
    : soundPath
}

/**
 * Builds a cache key for a file from its path, modified time and size, so that a replaced file
 * isn't served stale results.
 * @returns The key, or `null` if the file doesn't exist.
 */
async function fileCacheKey(filePath: string): Promise<string | null> {
  try {
    const { mtimeMs, size } = await stat(filePath)
    return `${filePath}|${mtimeMs}|${size}`
  } catch {
    return null
  }
}

/**
 * Stores a value in a cache map, evicting the oldest entry once the map is full.
 */
function setBounded<T>(cache: Map<string, T>, maxEntries: number, key: string, value: T) {
  if (cache.size >= maxEntries) {
    cache.delete(cache.keys().next().value!)
  }
  cache.set(key, value)
}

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
    const filePath = resolveSoundPath(request.path)
    const cacheKey = await fileCacheKey(filePath)
    if (cacheKey === null) {
      return { coverArt: null }
    }

    if (coverArtCache.has(cacheKey)) {
      return { coverArt: coverArtCache.get(cacheKey)! }
    }

    const coverArt = await extractCoverArt(ffmpegPath, filePath)
    setBounded(coverArtCache, maxCoverArtCacheEntries, cacheKey, coverArt)

    return { coverArt }
  },
  /**
   * @inheritdoc
   */
  GetDuration: async function (request) {
    const filePath = resolveSoundPath(request.path)
    const cacheKey = await fileCacheKey(filePath)
    if (cacheKey === null) {
      return { durationMs: null }
    }

    if (durationCache.has(cacheKey)) {
      return { durationMs: durationCache.get(cacheKey)! }
    }

    const durationMs = await probeDurationMs(ffmpegPath, filePath)
    setBounded(durationCache, maxDurationCacheEntries, cacheKey, durationMs)

    return { durationMs }
  }
}
