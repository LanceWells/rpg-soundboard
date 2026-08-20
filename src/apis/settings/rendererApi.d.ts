import type { SettingsStorageStructureV1 } from './structure/v1'
import type { ISettingsApi } from './api'

/**
 * The renderer-facing view of {@link ISettingsApi}, exposed on `window.settings` by the preload
 * `contextBridge`. Both methods cross the `ipcRenderer.invoke` boundary, so both return a
 * `Promise` regardless of whether the main-process implementation needs to await anything.
 */
export interface ISettingsRendererApi {
  /**
   * Fetches the current settings.
   */
  FetchSettings(): Promise<SettingsStorageStructureV1>

  /**
   * Persists the provided settings.
   * @param newSettings The settings that should be saved.
   */
  UpdateSettings(newSettings: SettingsStorageStructureV1): Promise<void>
}
