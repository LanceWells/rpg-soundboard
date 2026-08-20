import { ipcMain } from 'electron'
import { IconsApi } from '../../apis/audio/methods/icons'
import type {
  GenGroupInputRequest,
  GetIconRequest,
  SearchIconsRequest
} from '../../apis/audio/types/icons'

/**
 * Registers `ipcMain.handle` wiring for {@link IconsApi}.
 */
export function registerIconsIpc(): void {
  ipcMain.handle('audio:icons:gen-group-input', (_e, req: GenGroupInputRequest) =>
    IconsApi.GenGroupInput(req)
  )
  ipcMain.handle('audio:icons:search', (_e, req: SearchIconsRequest) => IconsApi.Search(req))
  ipcMain.handle('audio:icons:get-icon', (_e, req: GetIconRequest) => IconsApi.GetIcon(req))
}
