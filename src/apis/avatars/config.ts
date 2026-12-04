import {
  ConfigMigrations,
  IMigratableConfig,
  MigratableConfigStorage
} from '../../utils/migratableConfigStorage'
import type { Character, MicSettings } from './types'

export type AvatarsStorageStructureV1 = IMigratableConfig & {
  characters: Character[]
  mic: MicSettings
}

export const DefaultMicSettings: MicSettings = { deviceId: null, thresholdDb: -45, attackMs: 250 }

/**
 * The persisted characters and mic settings, stored as `avatars.json` in the app data folder.
 */
export class AvatarsStorage extends MigratableConfigStorage<AvatarsStorageStructureV1> {
  constructor() {
    super('avatars', {
      characters: [],
      mic: { ...DefaultMicSettings },
      version: 1
    })

    this.migrateConfig()
  }

  getMigrations(): ConfigMigrations {
    return []
  }
}

export const AvatarsConfig = new AvatarsStorage()
