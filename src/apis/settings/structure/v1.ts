import { IMigratableConfig } from '../../../utils/migratableConfigStorage'

export type SettingsStorageStructureV1 = IMigratableConfig & {
  audioStorageFolder: string
  copyFilesToStorage: boolean
  soundtrackVolumeModifier: number
}
