import { ipcMain } from 'electron'
import { SoundsAudioAPI } from '../../apis/audio/methods/sounds'
import type { PreviewSoundRequest } from '../../apis/audio/types/sounds'

/**
 * Registers `ipcMain.handle` wiring for {@link SoundsAudioAPI}.
 */
export function registerSoundsIpc(): void {
  ipcMain.handle('audio:sounds:preview', (_e, req: PreviewSoundRequest) =>
    SoundsAudioAPI.Preview(req)
  )
}
