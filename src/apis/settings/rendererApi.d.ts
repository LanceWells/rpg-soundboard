import type { SettingsStorageStructureV1 } from './structure/v1'
import type { MoveSoundsProgress } from './types/moveSounds'

/**
 * The renderer-facing view of `ISettingsApi` (in `./api`, which isn't imported here: that would pull
 * main-process code into the renderer's project), exposed on `window.settings` by the preload
 * `contextBridge`. Both `FetchSettings`/`UpdateSettings` cross the `ipcRenderer.invoke` boundary,
 * so both return a `Promise` regardless of whether the main-process implementation needs to await
 * anything.
 */
export interface ISettingsRendererApi {
  /**
   * Fetches the current settings.
   */
  FetchSettings(): Promise<SettingsStorageStructureV1>

  /**
   * Persists the provided settings. If this triggers a move of audio files to a new
   * `audioStorageFolder`, the returned promise doesn't resolve until the whole move (copy,
   * validate, commit, delete) has finished - use {@link OnUpdateSettingsProgress} to observe it
   * while it's in flight.
   * @param newSettings The settings that should be saved.
   */
  UpdateSettings(newSettings: SettingsStorageStructureV1): Promise<void>

  /**
   * Subscribes to progress pushes for an in-flight `UpdateSettings` audio-folder move. The main
   * process pushes updates on an interval (not something you poll for) for as long as a move is
   * running, plus one guaranteed final push with the terminal state.
   * @param callback Called with each progress snapshot.
   * @returns An unsubscribe function - call it (e.g. from a `useEffect` cleanup) to stop listening.
   */
  OnUpdateSettingsProgress(callback: (progress: MoveSoundsProgress) => void): () => void
}
