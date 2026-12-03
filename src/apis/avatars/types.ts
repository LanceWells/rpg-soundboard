import { IMigratableConfig } from '../../utils/migratableConfigStorage'

/**
 * Identifies a character, e.g. `chr-1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed`.
 */
export type CharacterID = `chr-${string}`

/**
 * The four images a character can have: mouth closed or open, each with or without a blink.
 */
export type AvatarSlot = 'closed' | 'open' | 'closedBlink' | 'openBlink'

export const AvatarSlots: readonly AvatarSlot[] = ['closed', 'open', 'closedBlink', 'openBlink']

/**
 * A character shown in an OBS overlay.
 */
export type Character = {
  id: CharacterID
  name: string
  /**
   * The file name of each image the character has, inside its folder under `<AppData>/avatars/`.
   * Missing slots fall back to another image (see `imageForFrame` in the renderer).
   */
  images: Partial<Record<AvatarSlot, string>>
}

/**
 * How the app decides that the user is talking. Shared by every character.
 */
export type MicSettings = {
  /**
   * The input device to listen to, or `null` for the system default.
   */
  deviceId: string | null
  /**
   * The level, in dBFS, at or above which the user counts as talking.
   */
  thresholdDb: number
  /**
   * How long, in ms, the level must stay past the threshold before counting as talking. Filters out
   * pops and clicks, at the cost of the mouth opening that much later.
   */
  attackMs: number
}

export const DefaultMicSettings: MicSettings = { deviceId: null, thresholdDb: -45, attackMs: 250 }

export type AvatarsStorageStructureV1 = IMigratableConfig & {
  characters: Character[]
  mic: MicSettings
}

/**
 * Everything the characters page needs.
 */
export type AvatarsState = {
  characters: Character[]
  mic: MicSettings
}

export type CreateCharacterRequest = { name: string }
export type RenameCharacterRequest = { id: CharacterID; name: string }
export type DeleteCharacterRequest = { id: CharacterID }
export type SetCharacterImageRequest = {
  id: CharacterID
  slot: AvatarSlot
  /**
   * The absolute path of the image to copy in.
   */
  sourcePath: string
}
