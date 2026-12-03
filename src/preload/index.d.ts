import type { IAudioRendererApi } from 'src/apis/audio/rendererInterface'
import type { ISettingsRendererApi } from 'src/apis/settings/rendererApi'
import type { IAvatarsRendererApi } from 'src/apis/avatars/rendererApi'

declare global {
  interface Window {
    audio: IAudioRendererApi
    settings: ISettingsRendererApi
    /**
     * The OBS character overlays. Only present inside the app's own window: an overlay loaded in
     * OBS has no preload, so this is `undefined` there.
     */
    avatars?: IAvatarsRendererApi
    electronApi: {
      /**
       * Resolves the real filesystem path for a `File` selected via an `<input type="file">`.
       * @param file The file to resolve a path for.
       */
      getFilePath(file: File): string

      /**
       * Opens the native OS folder-picker dialog.
       * @returns The chosen folder's absolute path, or `null` if the dialog was cancelled.
       */
      pickFolder(): Promise<string | null>
    }
  }
}
