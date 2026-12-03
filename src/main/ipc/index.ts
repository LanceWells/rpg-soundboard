import { registerGroupsIpc } from './registerGroupsIpc'
import { registerSoundsIpc } from './registerSoundsIpc'
import { registerIconsIpc } from './registerIconsIpc'
import { registerSettingsIpc } from './registerSettingsIpc'
import { registerElectronIpc } from './registerElectronIpc'
import { registerAvatarIpc } from './registerAvatarIpc'

/**
 * Registers every `ipcMain.handle` channel that the renderer's `window.audio`/`window.settings`/
 * `window.electronApi` bridges call into. Must run before any renderer window is created.
 */
export function registerAllIpcHandlers(): void {
  registerGroupsIpc()
  registerSoundsIpc()
  registerIconsIpc()
  registerSettingsIpc()
  registerElectronIpc()
  registerAvatarIpc()
}
