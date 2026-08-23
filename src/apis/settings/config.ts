import { ConfigMigrations, MigratableConfigStorage } from '../../utils/migratableConfigStorage'
import { GetAppDataPath } from '../../utils/paths'
import { SettingsStorageStructureV1 } from './structure/v1'

export class SettingsStorage extends MigratableConfigStorage<SettingsStorageStructureV1> {
  constructor() {
    super('settings', {
      audioStorageFolder: GetAppDataPath(),
      copyFilesToStorage: true,
      soundtrackVolumeModifier: 0.25,
      outputDeviceId: null,
      previewOutputDeviceId: null,
      version: 1
    })

    this.migrateConfig()
  }

  getMigrations(): ConfigMigrations {
    return []
  }
}

export const SettingsConfig = new SettingsStorage()
