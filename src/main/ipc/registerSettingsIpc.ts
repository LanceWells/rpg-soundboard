import { ipcMain } from 'electron'
import { settingsApi } from '../../apis/settings/api'
import type { SettingsStorageStructureV1 } from '../../apis/settings/structure/v1'

/**
 * Registers `ipcMain.handle` wiring for {@link settingsApi}.
 */
export function registerSettingsIpc(): void {
  ipcMain.handle('settings:fetch', () => settingsApi.FetchSettings())
  ipcMain.handle('settings:update', (_e, newSettings: SettingsStorageStructureV1) =>
    settingsApi.UpdateSettings(newSettings)
  )
}
