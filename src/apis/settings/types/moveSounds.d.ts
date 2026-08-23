/**
 * The stage a {@link MoveSoundsReporter} progress update belongs to. `'noop'` means no move was
 * necessary (the folder didn't actually change, or there was nothing to move); `'failed'` means
 * the move was aborted - see {@link MoveSoundsProgress.error}.
 */
export type MoveSoundsPhase = 'noop' | 'copying' | 'validating' | 'deleting' | 'complete' | 'failed'

/**
 * A snapshot of progress while moving audio files from an old `audioStorageFolder` to a new one.
 */
export type MoveSoundsProgress = {
  phase: MoveSoundsPhase

  /**
   * Total number of files that need to be moved. `0` for a `'noop'` move.
   */
  totalFiles: number

  /**
   * Number of files copied to the new location so far.
   */
  copiedFiles: number

  /**
   * Number of copied files that have passed the post-copy spot-check so far.
   */
  validatedFiles: number

  /**
   * Number of old files deleted so far. Deletion only ever starts after every file has been
   * copied *and* validated.
   */
  deletedFiles: number

  /**
   * Present only when `phase === 'failed'`. Nothing is committed or deleted when this happens -
   * the old folder remains authoritative.
   */
  error?: string
}

/**
 * Callback invoked with a fresh snapshot every time move progress changes.
 */
export type MoveSoundsReporter = (progress: MoveSoundsProgress) => void
