import fs from 'node:fs'
import path from 'node:path'

/**
 * A resolved, ready-to-execute audio-file move: every relative file path that needs to move from
 * `oldBoardData` to `newBoardData`.
 */
export type PlannedMove = {
  /**
   * Paths of files to move, relative to `oldBoardData`/`newBoardData` (e.g. `"grp-abc/1.mp3"`).
   */
  files: string[]
  oldBoardData: string
  newBoardData: string
}

/**
 * Resolves whether an `audioStorageFolder` change actually requires moving files, and if so, what
 * to move. Returns `null` for every no-op case: the two folders resolve to the same path, the old
 * folder has no `board-data` directory at all, or that directory is empty.
 * @param oldFolder The current `audioStorageFolder`.
 * @param newFolder The new `audioStorageFolder`.
 */
export async function planMove(oldFolder: string, newFolder: string): Promise<PlannedMove | null> {
  const oldRoot = path.resolve(oldFolder)
  const newRoot = path.resolve(newFolder)

  if (oldRoot === newRoot) {
    return null
  }

  const oldBoardData = path.join(oldRoot, 'board-data')
  if (!fs.existsSync(oldBoardData)) {
    return null
  }

  const files = await enumerateFiles(oldBoardData)
  if (files.length === 0) {
    return null
  }

  return { files, oldBoardData, newBoardData: path.join(newRoot, 'board-data') }
}

/**
 * Recursively lists every file under `rootDir`, returned as paths relative to `rootDir`.
 *
 * Hand-rolled rather than `fs.promises.readdir(dir, { recursive: true })`: that option's dirent
 * path property has changed name across Node versions (`path` vs `parentPath`), and a flat
 * per-directory walk is much simpler to mock in tests.
 */
async function enumerateFiles(rootDir: string): Promise<string[]> {
  const results: string[] = []
  const stack: string[] = [rootDir]

  while (stack.length > 0) {
    const currentDir = stack.pop()!
    const entries = await fs.promises.readdir(currentDir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name)
      if (entry.isDirectory()) {
        stack.push(fullPath)
      } else if (entry.isFile()) {
        results.push(path.relative(rootDir, fullPath))
      }
    }
  }

  return results
}

/**
 * Copies every file in `plan` from its old location to its new one, creating destination
 * directories as needed. Throws (aborting the whole move) if any single copy fails - the old
 * files are never touched by this step, so a failure here leaves the old location fully intact.
 * @param plan The move to perform, from {@link planMove}.
 * @param onProgress Called with the running count of files copied so far, after each file.
 */
export async function copyFiles(
  plan: PlannedMove,
  onProgress: (copiedFiles: number) => void
): Promise<void> {
  let copied = 0

  for (const relativePath of plan.files) {
    const dst = path.join(plan.newBoardData, relativePath)
    await fs.promises.mkdir(path.dirname(dst), { recursive: true })
    await fs.promises.copyFile(path.join(plan.oldBoardData, relativePath), dst)
    onProgress(++copied)
  }
}

/**
 * Spot-checks every copied file by comparing its size against the original - cheap (no content
 * reads), but enough to catch a truncated or missing copy.
 * @param plan The move that was just performed by {@link copyFiles}.
 * @param onProgress Called with the running count of files validated so far, after each file.
 * @returns The relative paths of any files that failed the check (empty when everything is valid).
 */
export async function validateFiles(
  plan: PlannedMove,
  onProgress: (validatedFiles: number) => void
): Promise<string[]> {
  const mismatches: string[] = []
  let validated = 0

  for (const relativePath of plan.files) {
    try {
      const [srcStat, dstStat] = await Promise.all([
        fs.promises.stat(path.join(plan.oldBoardData, relativePath)),
        fs.promises.stat(path.join(plan.newBoardData, relativePath))
      ])

      if (srcStat.size !== dstStat.size) {
        mismatches.push(relativePath)
      }
    } catch {
      // Destination missing (or source vanished mid-move) - treat as a failed spot-check.
      mismatches.push(relativePath)
    }

    onProgress(++validated)
  }

  return mismatches
}

/**
 * Deletes every old file in `plan`, best-effort. Only ever called after {@link copyFiles} and
 * {@link validateFiles} have both fully succeeded, so a failure to delete here (e.g. a file
 * locked by an in-progress playback on Windows) is non-fatal - it just leaves a harmless leftover
 * in the old location. Never throws.
 * @param plan The move that was copied and validated.
 * @param onProgress Called with the running count of files deleted so far, after each file.
 */
export async function deleteFiles(
  plan: PlannedMove,
  onProgress: (deletedFiles: number) => void
): Promise<void> {
  let deleted = 0

  for (const relativePath of plan.files) {
    try {
      await fs.promises.rm(path.join(plan.oldBoardData, relativePath))
    } catch (err) {
      console.error(`Failed to delete old sound file after move: ${relativePath}`, err)
    }

    onProgress(++deleted)
  }

  try {
    await fs.promises.rm(plan.oldBoardData, { recursive: true, force: true })
  } catch (err) {
    console.error(`Failed to remove old board-data directory: ${plan.oldBoardData}`, err)
  }
}
