import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import type { IAudioRendererApi } from '../apis/audio/rendererInterface'
import type { ISettingsRendererApi } from '../apis/settings/rendererApi'
import type { IAvatarsRendererApi } from '../apis/avatars/rendererApi'
import type { MoveSoundsProgress } from '../apis/settings/types/moveSounds'

/**
 * Renderer-facing `window.audio` bridge. Every method is a thin `ipcRenderer.invoke` wrapper over
 * the channels registered by `src/main/ipc/registerGroupsIpc.ts`,
 * `registerSoundsIpc.ts`, and `registerIconsIpc.ts`.
 */
const audio: IAudioRendererApi = {
  Groups: {
    Get: (request) => ipcRenderer.invoke('audio:groups:get', request),
    GetAll: () => ipcRenderer.invoke('audio:groups:get-all'),
    CreateBulk: (request) => ipcRenderer.invoke('audio:groups:create-bulk', request),
    Create: (request) => ipcRenderer.invoke('audio:groups:create', request),
    Update: (request) => ipcRenderer.invoke('audio:groups:update', request),
    Delete: (request) => ipcRenderer.invoke('audio:groups:delete', request),
    GetSounds: (request) => ipcRenderer.invoke('audio:groups:get-sounds', request),
    CreateSequence: (request) => ipcRenderer.invoke('audio:groups:create-sequence', request),
    UpdateSequence: (request) => ipcRenderer.invoke('audio:groups:update-sequence', request),
    GetPinnedSearches: (request) =>
      ipcRenderer.invoke('audio:groups:get-pinned-searches', request),
    UpdatePinnedSearches: (request) =>
      ipcRenderer.invoke('audio:groups:update-pinned-searches', request)
  },
  Sounds: {
    Preview: (request) => ipcRenderer.invoke('audio:sounds:preview', request),
    GetCoverArt: (request) => ipcRenderer.invoke('audio:sounds:get-cover-art', request),
    GetDuration: (request) => ipcRenderer.invoke('audio:sounds:get-duration', request)
  },
  Icons: {
    GenGroupInput: (request) => ipcRenderer.invoke('audio:icons:gen-group-input', request),
    Search: (request) => ipcRenderer.invoke('audio:icons:search', request),
    GetIcon: (request) => ipcRenderer.invoke('audio:icons:get-icon', request)
  }
}

/**
 * Renderer-facing `window.settings` bridge. See `src/main/ipc/registerSettingsIpc.ts`.
 */
const settings: ISettingsRendererApi = {
  FetchSettings: () => ipcRenderer.invoke('settings:fetch'),
  UpdateSettings: (newSettings) => ipcRenderer.invoke('settings:update', newSettings),
  OnUpdateSettingsProgress: (callback) => {
    const listener = (_event: IpcRendererEvent, progress: MoveSoundsProgress) => callback(progress)
    ipcRenderer.on('settings:update-progress', listener)
    return () => ipcRenderer.removeListener('settings:update-progress', listener)
  }
}

/**
 * Bridge for the handful of Electron utilities the renderer needs directly: resolving a real
 * filesystem path for a `File` picked via an `<input type="file">` (`webUtils` isn't otherwise
 * reachable from a sandboxed, non-Node-integrated renderer), and opening the native folder-picker
 * dialog (a `<input webkitdirectory>` can't represent an empty folder at all, and only ever hands
 * back the files found inside a folder rather than the folder itself - `dialog.showOpenDialog` is
 * main-process-only, hence the IPC round trip here instead of a direct preload call).
 */
const electronApi = {
  getFilePath(file: File) {
    return webUtils.getPathForFile(file)
  },
  pickFolder(): Promise<string | null> {
    return ipcRenderer.invoke('electron:pick-folder')
  }
}

/**
 * Renderer-facing `window.avatars` bridge for the OBS character overlays. See
 * `src/main/ipc/registerAvatarIpc.ts`.
 */
const avatars: IAvatarsRendererApi = {
  GetAll: () => ipcRenderer.invoke('avatars:get-all'),
  Create: (request) => ipcRenderer.invoke('avatars:create', request),
  Rename: (request) => ipcRenderer.invoke('avatars:rename', request),
  Delete: (request) => ipcRenderer.invoke('avatars:delete', request),
  SetImage: (request) => ipcRenderer.invoke('avatars:set-image', request),
  SetMic: (mic) => ipcRenderer.invoke('avatars:set-mic', mic),
  SetTalking: (talking) => ipcRenderer.send('avatars:set-talking', talking),
  CopyText: (text) => ipcRenderer.invoke('avatars:copy-text', text),
  // Fixed for the app's lifetime, so read once, synchronously, before the page's code needs it.
  ServerOrigin: ipcRenderer.sendSync('avatars:server-origin')
}

try {
  contextBridge.exposeInMainWorld('audio', audio)
  contextBridge.exposeInMainWorld('avatars', avatars)
  contextBridge.exposeInMainWorld('settings', settings)
  contextBridge.exposeInMainWorld('electronApi', electronApi)
} catch (error) {
  console.error(error)
}
