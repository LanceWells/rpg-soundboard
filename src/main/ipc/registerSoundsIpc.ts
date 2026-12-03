import { ipcMain } from 'electron'
import { SoundsAudioAPI } from '../../apis/audio/methods/sounds'
import type {
  GetCoverArtRequest,
  GetDurationRequest,
  PreviewSoundRequest
} from '../../apis/audio/types/sounds'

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
  ipcMain.handle('audio:sounds:get-duration', (_e, req: GetDurationRequest) =>
    SoundsAudioAPI.GetDuration(req)
  )
}
