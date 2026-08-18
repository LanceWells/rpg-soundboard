import { ElectronAPI } from '@electron-toolkit/preload'
import type { IAudioApi } from 'src/apis/audio/interface'
import type { ISettingsApi } from 'src/apis/settings/api'

declare global {
  interface Window {
    electron: ElectronAPI
    api: unknown
    audio: IAudioApi
    settings: ISettingsApi
  }
}
