import { ipcMain } from 'electron'
import { SoundsAudioAPI } from '../../apis/audio/methods/sounds'
import type { GetCoverArtRequest, PreviewSoundRequest } from '../../apis/audio/types/sounds'

/**
 * Registers `ipcMain.handle` wiring for {@link SoundsAudioAPI}.
 */
export function registerSoundsIpc(): void {
  ipcMain.handle('audio:sounds:preview', (_e, req: PreviewSoundRequest) =>
    SoundsAudioAPI.Preview(req)
  )
  ipcMain.handle('audio:sounds:get-cover-art', (_e, req: GetCoverArtRequest) =>
    SoundsAudioAPI.GetCoverArt(req)
  )
}
