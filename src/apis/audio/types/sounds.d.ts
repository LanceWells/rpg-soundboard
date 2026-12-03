import { SoundEffectEditableFields } from './items'
import { SupportedFileTypes } from '../supportedFileTypes'

/**
 * The request object for {@link ISounds.Preview}.
 */
export type PreviewSoundRequest = {
  /**
   * The set of editable fields for a given sound effect. Note that we only require the editable
   * fields as there is no ID, etc. that can be attributed to an unsaved sound.
   */
  effect: SoundEffectEditableFields
}

/**
 * The response object for {@link ISounds.Preview}.
 */
export type PreviewSoundResponse = {
  /**
   * The base64, data URL for a given sound effect.
   */
  soundB64: string

  /**
   * The format for the original sound effect. Note that this is required when playing a sound via
   * a data URL.
   */
  format: SupportedFileTypes

  /**
   * The volume to play for the sound effect. Will range from 0 to 200.
   */
  volume: number

  /**
   * For preview sounds, this will generally be "false". The reason is that sound previews go
   * through a different process from typical group sound fetching. For sound gruops we fetch from
   * the user's application data folder while for previews, we use a data URL from a file loaded
   * anywhere on the user's system.
   *
   * The resulting data URL is trimmed, so the general html5 selection process is different.
   */
  useHtml5: boolean
}

/**
 * The request object for {@link ISounds.GetCoverArt}.
 */
export type GetCoverArtRequest = {
  /**
   * The path of the sound file, either an `aud://` path or an absolute path on disk.
   */
  path: string
}

/**
 * The response object for {@link ISounds.GetCoverArt}.
 */
export type GetCoverArtResponse = {
  /**
   * A `data:` URL for the file's embedded cover art, or `null` if it has none.
   */
  coverArt: string | null
}

/**
 * The request object for {@link ISounds.GetDuration}.
 */
export type GetDurationRequest = {
  /**
   * The path of the sound file, either an `aud://` path or an absolute path on disk.
   */
  path: string
}

/**
 * The response object for {@link ISounds.GetDuration}.
 */
export type GetDurationResponse = {
  /**
   * The length of the sound in milliseconds, or `null` if it couldn't be determined.
   */
  durationMs: number | null
}

/**
 * A fragment of the larger audio interface.
 *
 * These items refer to sound-related actions that are not part of a particular container type.
 */
export interface ISounds {
  /**
   * Generates a short base64-encoded preview of the provided sound effect using ffmpeg.
   * The preview is trimmed to 30 seconds and encoded as ogg/vorbis.
   * @param request See {@link PreviewSoundRequest}.
   */
  Preview(request: PreviewSoundRequest): Promise<PreviewSoundResponse>

  /**
   * Extracts the cover art embedded in a sound file (e.g. an album cover in an MP3 or FLAC), using
   * ffmpeg. Results are cached per file.
   * @param request See {@link GetCoverArtRequest}.
   */
  GetCoverArt(request: GetCoverArtRequest): Promise<GetCoverArtResponse>

  /**
   * Reads a sound file's length from its headers using ffmpeg (without decoding it). Results are
   * cached per file.
   * @param request See {@link GetDurationRequest}.
   */
  GetDuration(request: GetDurationRequest): Promise<GetDurationResponse>
}
