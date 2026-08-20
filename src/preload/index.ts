import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { IAudioRendererApi } from '../apis/audio/rendererInterface'
import type { ISettingsRendererApi } from '../apis/settings/rendererApi'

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
    Preview: (request) => ipcRenderer.invoke('audio:sounds:preview', request)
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
  UpdateSettings: (newSettings) => ipcRenderer.invoke('settings:update', newSettings)
}

/**
 * Bridge for the handful of `webUtils` calls the renderer needs (resolving a real filesystem path
 * for a `File` picked via an `<input type="file">`) - `webUtils` isn't otherwise reachable from a
 * sandboxed, non-Node-integrated renderer.
 */
const electronApi = {
  getFilePath(file: File) {
    return webUtils.getPathForFile(file)
  }
}

try {
  contextBridge.exposeInMainWorld('audio', audio)
  contextBridge.exposeInMainWorld('settings', settings)
  contextBridge.exposeInMainWorld('electronApi', electronApi)
} catch (error) {
  console.error(error)
}
