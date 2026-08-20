import { ipcMain } from 'electron'
import { GroupsAudioAPI } from '../../apis/audio/methods/groups'
import type {
  GetRequest,
  CreateBulkRequest,
  CreateRequest,
  UpdateRequest,
  DeleteRequest,
  GetSoundsRequest,
  CreateSequenceRequest,
  UpdateSequenceRequest,
  GetPinnedSearchesRequest,
  UpdatePinnedSearchesRequest
} from '../../apis/audio/types/groups'

/**
 * Registers `ipcMain.handle` wiring for every {@link GroupsAudioAPI} method, one channel per
 * method, delegating straight through to the existing implementation.
 */
export function registerGroupsIpc(): void {
  ipcMain.handle('audio:groups:get', (_e, req: GetRequest) => GroupsAudioAPI.Get(req))
  ipcMain.handle('audio:groups:get-all', () => GroupsAudioAPI.GetAll())
  ipcMain.handle('audio:groups:create-bulk', (_e, req: CreateBulkRequest) =>
    GroupsAudioAPI.CreateBulk(req)
  )
  ipcMain.handle('audio:groups:create', (_e, req: CreateRequest) => GroupsAudioAPI.Create(req))
  ipcMain.handle('audio:groups:update', (_e, req: UpdateRequest) => GroupsAudioAPI.Update(req))
  ipcMain.handle('audio:groups:delete', (_e, req: DeleteRequest) => GroupsAudioAPI.Delete(req))
  ipcMain.handle('audio:groups:get-sounds', (_e, req: GetSoundsRequest) =>
    GroupsAudioAPI.GetSounds(req)
  )
  ipcMain.handle('audio:groups:create-sequence', (_e, req: CreateSequenceRequest) =>
    GroupsAudioAPI.CreateSequence(req)
  )
  ipcMain.handle('audio:groups:update-sequence', (_e, req: UpdateSequenceRequest) =>
    GroupsAudioAPI.UpdateSequence(req)
  )
  ipcMain.handle('audio:groups:get-pinned-searches', (_e, req: GetPinnedSearchesRequest) =>
    GroupsAudioAPI.GetPinnedSearches(req)
  )
  ipcMain.handle('audio:groups:update-pinned-searches', (_e, req: UpdatePinnedSearchesRequest) =>
    GroupsAudioAPI.UpdatePinnedSearches(req)
  )
}
