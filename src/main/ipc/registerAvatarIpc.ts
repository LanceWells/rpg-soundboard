import { clipboard, ipcMain } from 'electron'
import { avatarsApi } from '../../apis/avatars/api'
import type {
  CreateCharacterRequest,
  DeleteCharacterRequest,
  MicSettings,
  RenameCharacterRequest,
  SetCharacterImageRequest
} from '../../apis/avatars/types'
import { AvatarServerOrigin, notifyCharactersChanged, setTalking } from '../avatarServer'

/**
 * Registers the IPC wiring for {@link avatarsApi}, and the talking state the app window reports.
 * Anything that changes a character also tells open overlays to reload it.
 */
export function registerAvatarIpc(): void {
  ipcMain.handle('avatars:get-all', () => avatarsApi.GetAll())

  ipcMain.handle('avatars:create', (_e, request: CreateCharacterRequest) => {
    const created = avatarsApi.Create(request)
    notifyCharactersChanged()
    return created
  })

  ipcMain.handle('avatars:rename', (_e, request: RenameCharacterRequest) => {
    const renamed = avatarsApi.Rename(request)
    notifyCharactersChanged()
    return renamed
  })

  ipcMain.handle('avatars:delete', async (_e, request: DeleteCharacterRequest) => {
    await avatarsApi.Delete(request)
    notifyCharactersChanged()
  })

  ipcMain.handle('avatars:set-image', async (_e, request: SetCharacterImageRequest) => {
    const updated = await avatarsApi.SetImage(request)
    notifyCharactersChanged()
    return updated
  })

  ipcMain.handle('avatars:set-mic', (_e, mic: MicSettings) => avatarsApi.SetMic(mic))

  ipcMain.on('avatars:set-talking', (_e, talking: boolean) => setTalking(talking === true))

  // The renderer can't write to the clipboard itself: its permission handler only allows media.
  ipcMain.handle('avatars:copy-text', (_e, text: string) => clipboard.writeText(String(text)))

  ipcMain.on('avatars:server-origin', (event) => {
    event.returnValue = AvatarServerOrigin
  })
}
