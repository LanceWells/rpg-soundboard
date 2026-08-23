import { IMigratableConfig } from '../../../utils/migratableConfigStorage'

export type SettingsStorageStructureV1 = IMigratableConfig & {
  audioStorageFolder: string
  copyFilesToStorage: boolean
  soundtrackVolumeModifier: number
  /** Output device ID for regular playback, or `null` for the system default. */
  outputDeviceId: string | null
  /** Output device ID for previewing a sound (see Ctx.Preview), or `null` for the system default. */
  previewOutputDeviceId: string | null
}
