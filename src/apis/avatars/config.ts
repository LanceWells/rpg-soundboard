import { ConfigMigrations, MigratableConfigStorage } from '../../utils/migratableConfigStorage'
import { AvatarsStorageStructureV1, DefaultMicSettings } from './types'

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
