import { SettingsConfig } from './config'
import { SettingsStorageStructureV1 } from './structure/v1'
import { MoveSoundsProgress, MoveSoundsReporter } from './types/moveSounds'
import { copyFiles, deleteFiles, planMove, validateFiles } from './methods/moveSounds'

export type ISettingsApi = {
  /**
   * Persists the provided settings. If `audioStorageFolder` changed, moves every existing audio
   * file from the old folder to the new one first - see {@link MoveSoundsProgress} for the phases
   * this goes through. The new folder is only committed after the moved files have been copied
   * *and* spot-checked; the old files are only deleted after that commit succeeds.
   * @param newSettings The settings that should be saved.
   * @param onProgress Optional - called with progress updates while a file move is in flight.
   */
  UpdateSettings: (
    newSettings: SettingsStorageStructureV1,
    onProgress?: MoveSoundsReporter
  ) => Promise<void>
  FetchSettings: () => SettingsStorageStructureV1
}

export const settingsApi: ISettingsApi = {
  FetchSettings() {
    return structuredClone(SettingsConfig.Config)
  },

  async UpdateSettings(newSettings, onProgress = () => {}) {
    const plan = await planMove(SettingsConfig.Config.audioStorageFolder, newSettings.audioStorageFolder)

    const progress: MoveSoundsProgress = {
      phase: 'noop',
      totalFiles: 0,
      copiedFiles: 0,
      validatedFiles: 0,
      deletedFiles: 0
    }
    const emit = (partial: Partial<MoveSoundsProgress>) => {
      Object.assign(progress, partial)
      onProgress({ ...progress })
    }

    if (plan === null) {
      // Nothing to move (same folder, or the old folder had no board-data yet) - still commit, so
      // e.g. picking a fresh empty folder is saveable.
      SettingsConfig.Config = newSettings
      emit({ phase: 'noop' })
      return
    }

    try {
      emit({ phase: 'copying', totalFiles: plan.files.length })
      await copyFiles(plan, (copiedFiles) => emit({ copiedFiles }))

      emit({ phase: 'validating' })
      const mismatches = await validateFiles(plan, (validatedFiles) => emit({ validatedFiles }))
      if (mismatches.length > 0) {
        throw new Error(
          `Could not move sound files to the new folder: ${mismatches.length} file(s) failed validation.`
        )
      }
    } catch (err) {
      emit({ phase: 'failed', error: err instanceof Error ? err.message : String(err) })
      // Nothing has been committed or deleted - the old folder remains authoritative.
      throw err
    }

    // Validation passed - only now point the app at the new folder, before touching old files.
    SettingsConfig.Config = newSettings

    emit({ phase: 'deleting' })
    await deleteFiles(plan, (deletedFiles) => emit({ deletedFiles }))

    emit({ phase: 'complete' })
  }
}
