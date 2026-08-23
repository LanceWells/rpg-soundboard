import { BrowserWindow, dialog, ipcMain, OpenDialogOptions } from 'electron'

const PICK_FOLDER_OPTIONS: OpenDialogOptions = {
  properties: ['openDirectory', 'createDirectory']
}

/**
 * Registers `ipcMain.handle` wiring for generic Electron utilities that don't belong to a
 * particular domain (audio/settings) - currently just the native folder picker.
 */
export function registerElectronIpc(): void {
  ipcMain.handle('electron:pick-folder', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const result = window
      ? await dialog.showOpenDialog(window, PICK_FOLDER_OPTIONS)
      : await dialog.showOpenDialog(PICK_FOLDER_OPTIONS)

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    return result.filePaths[0]
  })
}
