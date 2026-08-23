import { ipcMain } from 'electron'
import { settingsApi } from '../../apis/settings/api'
import type { SettingsStorageStructureV1 } from '../../apis/settings/structure/v1'
import type { MoveSoundsProgress } from '../../apis/settings/types/moveSounds'

const PROGRESS_CHANNEL = 'settings:update-progress'
const PROGRESS_INTERVAL_MS = 250

const NOOP_PROGRESS: MoveSoundsProgress = {
  phase: 'noop',
  totalFiles: 0,
  copiedFiles: 0,
  validatedFiles: 0,
  deletedFiles: 0
}

let updateInFlight = false

/**
 * Registers `ipcMain.handle` wiring for {@link settingsApi}.
 */
export function registerSettingsIpc(): void {
  ipcMain.handle('settings:fetch', () => settingsApi.FetchSettings())

  ipcMain.handle('settings:update', async (event, newSettings: SettingsStorageStructureV1) => {
    if (updateInFlight) {
      throw new Error('A settings update is already in progress.')
    }
    updateInFlight = true

    // The renderer wants progress pushed on an interval, not delivered one IPC message per file -
    // settingsApi.UpdateSettings's callback just updates `latest`; this interval is what actually
    // sends it, decoupled from how fast individual files move.
    let latest: MoveSoundsProgress = NOOP_PROGRESS
    const interval = setInterval(() => {
      event.sender.send(PROGRESS_CHANNEL, latest)
    }, PROGRESS_INTERVAL_MS)

    try {
      await settingsApi.UpdateSettings(newSettings, (progress) => {
        latest = progress
      })
    } catch (err) {
      if (latest.phase !== 'failed') {
        latest = {
          ...latest,
          phase: 'failed',
          error: err instanceof Error ? err.message : String(err)
        }
      }
      throw err
    } finally {
      clearInterval(interval)
      // Guaranteed final push - the terminal state is never missed between ticks, including a
      // move that finished before the interval ever fired once.
      event.sender.send(PROGRESS_CHANNEL, latest)
      updateInFlight = false
    }
  })
}
