import { registerGroupsIpc } from './registerGroupsIpc'
import { registerSoundsIpc } from './registerSoundsIpc'
import { registerIconsIpc } from './registerIconsIpc'
import { registerSettingsIpc } from './registerSettingsIpc'

/**
 * Registers every `ipcMain.handle` channel that the renderer's `window.audio`/`window.settings`
 * bridges call into. Must run before any renderer window is created.
 */
export function registerAllIpcHandlers(): void {
  registerGroupsIpc()
  registerSoundsIpc()
  registerIconsIpc()
  registerSettingsIpc()
}
