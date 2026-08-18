import { SettingsConfig } from './config'
import { SettingsStorageStructureV1 } from './structure/v1'

export type ISettingsApi = {
  UpdateSettings: (newSettings: SettingsStorageStructureV1) => void
  FetchSettings: () => SettingsStorageStructureV1
}

export const settingsApi: ISettingsApi = {
  FetchSettings() {
    return structuredClone(SettingsConfig.Config)
  },
  UpdateSettings(newSettings: SettingsStorageStructureV1) {
    SettingsConfig.Config = newSettings
  }
}
