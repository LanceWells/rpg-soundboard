import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { copyFile, mkdir, rm } from 'node:fs/promises'
import { GetAppDataPath } from '../../utils/paths'
import { AvatarsConfig, DefaultMicSettings } from './config'
import type {
  AvatarSlot,
  AvatarsState,
  Character,
  CharacterID,
  CreateCharacterRequest,
  DeleteCharacterRequest,
  MicSettings,
  RenameCharacterRequest,
  SetCharacterImageRequest
} from './types'

const AvatarSlots: readonly AvatarSlot[] = ['closed', 'open', 'closedBlink', 'openBlink']

/**
 * The image types a character can use, with the content type each is served as.
 */
export const AvatarImageTypes: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp'
}

const characterIdPattern = /^chr-[0-9a-f-]+$/i
const imageFilePattern = /^[a-z]+-\d+\.[a-z]+$/i

/**
 * The folder holding every character's images, one subfolder per character.
 */
export function avatarsRoot(): string {
  return path.join(GetAppDataPath(), 'avatars')
}

/**
 * Resolves a character image's path on disk, or `null` if the ID or file name isn't one this API
 * would have made. The server passes names straight from request URLs, so this is what stops a
 * request from reaching any other file.
 */
export function characterImagePath(id: string, file: string): string | null {
  if (!characterIdPattern.test(id) || !imageFilePattern.test(file)) {
    return null
  }
  if (!(path.extname(file).toLowerCase() in AvatarImageTypes)) {
    return null
  }
  return path.join(avatarsRoot(), id, file)
}

function findCharacter(id: CharacterID): Character {
  const character = AvatarsConfig.Config.characters.find((c) => c.id === id)
  if (!character) {
    throw new Error(`No character with ID ${id}`)
  }
  return character
}

function saveCharacter(updated: Character) {
  const config = AvatarsConfig.Config
  AvatarsConfig.Config = {
    ...config,
    characters: config.characters.map((c) => (c.id === updated.id ? updated : c))
  }
}

/**
 * Manages the characters shown in OBS overlays, and the mic settings that animate them.
 */
export const avatarsApi = {
  GetAll(): AvatarsState {
    const { characters, mic } = AvatarsConfig.Config
    // Fills in settings added since the file was saved.
    return structuredClone({ characters, mic: { ...DefaultMicSettings, ...mic } })
  },

  Create(request: CreateCharacterRequest): Character {
    const character: Character = {
      id: `chr-${randomUUID()}`,
      name: request.name.trim() || 'New character',
      images: {}
    }
    const config = AvatarsConfig.Config
    AvatarsConfig.Config = { ...config, characters: [...config.characters, character] }
    return structuredClone(character)
  },

  Rename(request: RenameCharacterRequest): Character {
    const updated = { ...findCharacter(request.id), name: request.name.trim() || 'Unnamed' }
    saveCharacter(updated)
    return structuredClone(updated)
  },

  async Delete(request: DeleteCharacterRequest): Promise<void> {
    findCharacter(request.id)
    const config = AvatarsConfig.Config
    AvatarsConfig.Config = {
      ...config,
      characters: config.characters.filter((c) => c.id !== request.id)
    }
    await rm(path.join(avatarsRoot(), request.id), { recursive: true, force: true })
  },

  /**
   * Copies an image into the character's folder for the given slot, replacing any image already
   * there. Each copy gets a new file name, so nothing (OBS included) can show a cached old image.
   */
  async SetImage(request: SetCharacterImageRequest): Promise<Character> {
    const character = findCharacter(request.id)
    if (!AvatarSlots.includes(request.slot)) {
      throw new Error(`Unknown image slot ${request.slot}`)
    }
    const ext = path.extname(request.sourcePath).toLowerCase()
    if (!(ext in AvatarImageTypes)) {
      throw new Error(`Unsupported image type ${ext || '(none)'}. Use PNG, JPEG, GIF or WebP.`)
    }

    const folder = path.join(avatarsRoot(), character.id)
    await mkdir(folder, { recursive: true })
    const file = `${request.slot}-${Date.now()}${ext}`
    await copyFile(request.sourcePath, path.join(folder, file))

    const previous = character.images[request.slot]
    const updated: Character = {
      ...character,
      images: { ...character.images, [request.slot]: file }
    }
    saveCharacter(updated)

    if (previous !== undefined) {
      await rm(path.join(folder, previous), { force: true })
    }
    return structuredClone(updated)
  },

  SetMic(mic: MicSettings): MicSettings {
    AvatarsConfig.Config = { ...AvatarsConfig.Config, mic: { ...mic } }
    return { ...mic }
  }
}

export type IAvatarsApi = typeof avatarsApi
