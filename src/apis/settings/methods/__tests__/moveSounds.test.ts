import { describe, it, expect, vi, beforeEach } from 'vitest'
import path from 'node:path'

vi.mock('node:fs', () => ({
  default: {
    existsSync: vi.fn(),
    promises: {
      readdir: vi.fn(),
      mkdir: vi.fn(),
      copyFile: vi.fn(),
      stat: vi.fn(),
      rm: vi.fn()
    }
  }
}))

import fs from 'node:fs'
import { planMove, copyFiles, validateFiles, deleteFiles, PlannedMove } from '../moveSounds'

const mockFs = fs as unknown as {
  existsSync: ReturnType<typeof vi.fn>
  promises: {
    readdir: ReturnType<typeof vi.fn>
    mkdir: ReturnType<typeof vi.fn>
    copyFile: ReturnType<typeof vi.fn>
    stat: ReturnType<typeof vi.fn>
    rm: ReturnType<typeof vi.fn>
  }
}

const OLD_FOLDER = path.join('C:', 'old')
const NEW_FOLDER = path.join('C:', 'new')
const OLD_BOARD_DATA = path.join(OLD_FOLDER, 'board-data')
const NEW_BOARD_DATA = path.join(NEW_FOLDER, 'board-data')

function direntFile(name: string) {
  return { name, isDirectory: () => false, isFile: () => true }
}

function direntDir(name: string) {
  return { name, isDirectory: () => true, isFile: () => false }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('planMove', () => {
  it('returns null when the folders resolve to the same path', async () => {
    const result = await planMove(OLD_FOLDER, OLD_FOLDER)
    expect(result).toBeNull()
    expect(mockFs.existsSync).not.toHaveBeenCalled()
  })

  it('returns null when the old folder has no board-data directory', async () => {
    mockFs.existsSync.mockReturnValue(false)

    const result = await planMove(OLD_FOLDER, NEW_FOLDER)

    expect(result).toBeNull()
  })

  it('returns null when board-data exists but is empty', async () => {
    mockFs.existsSync.mockReturnValue(true)
    mockFs.promises.readdir.mockResolvedValue([])

    const result = await planMove(OLD_FOLDER, NEW_FOLDER)

    expect(result).toBeNull()
  })

  it('returns every file found in a nested tree, relative to board-data', async () => {
    mockFs.existsSync.mockReturnValue(true)
    mockFs.promises.readdir.mockImplementation(async (dir: string) => {
      if (dir === OLD_BOARD_DATA) {
        return [direntDir('grp-abc'), direntFile('top.mp3')]
      }
      if (dir === path.join(OLD_BOARD_DATA, 'grp-abc')) {
        return [direntFile('1.mp3'), direntFile('2.mp3')]
      }
      return []
    })

    const result = await planMove(OLD_FOLDER, NEW_FOLDER)

    expect(result).not.toBeNull()
    expect(result?.oldBoardData).toBe(OLD_BOARD_DATA)
    expect(result?.newBoardData).toBe(NEW_BOARD_DATA)
    expect(result?.files.sort()).toEqual(
      [path.join('grp-abc', '1.mp3'), path.join('grp-abc', '2.mp3'), 'top.mp3'].sort()
    )
  })
})

describe('copyFiles', () => {
  const plan: PlannedMove = {
    files: [path.join('grp-abc', '1.mp3'), 'top.mp3'],
    oldBoardData: OLD_BOARD_DATA,
    newBoardData: NEW_BOARD_DATA
  }

  it('creates the destination directory and copies each file', async () => {
    await copyFiles(plan, () => {})

    expect(mockFs.promises.mkdir).toHaveBeenCalledTimes(2)
    expect(mockFs.promises.copyFile).toHaveBeenCalledTimes(2)
    expect(mockFs.promises.copyFile).toHaveBeenCalledWith(
      path.join(OLD_BOARD_DATA, 'grp-abc', '1.mp3'),
      path.join(NEW_BOARD_DATA, 'grp-abc', '1.mp3')
    )
  })

  it('reports progress with an incrementing count, one per file, in order', async () => {
    const progressCalls: number[] = []

    await copyFiles(plan, (copiedFiles) => progressCalls.push(copiedFiles))

    expect(progressCalls).toEqual([1, 2])
  })

  it('propagates a copy failure without continuing to the remaining files', async () => {
    mockFs.promises.copyFile.mockRejectedValueOnce(new Error('disk full'))

    await expect(copyFiles(plan, () => {})).rejects.toThrow('disk full')
    expect(mockFs.promises.copyFile).toHaveBeenCalledTimes(1)
  })
})

describe('validateFiles', () => {
  const plan: PlannedMove = {
    files: ['a.mp3', 'b.mp3'],
    oldBoardData: OLD_BOARD_DATA,
    newBoardData: NEW_BOARD_DATA
  }

  it('returns an empty list when every copied file matches the source size', async () => {
    mockFs.promises.stat.mockResolvedValue({ size: 100 })

    const mismatches = await validateFiles(plan, () => {})

    expect(mismatches).toEqual([])
  })

  it('reports a file whose copied size differs from the source', async () => {
    mockFs.promises.stat.mockImplementation(async (p: string) => ({
      size: p.includes(path.join(NEW_BOARD_DATA, 'a.mp3')) ? 50 : 100
    }))

    const mismatches = await validateFiles(plan, () => {})

    expect(mismatches).toEqual(['a.mp3'])
  })

  it('treats a missing destination file as a failed spot-check', async () => {
    mockFs.promises.stat.mockImplementation(async (p: string) => {
      if (p === path.join(NEW_BOARD_DATA, 'a.mp3')) {
        throw new Error('ENOENT')
      }
      return { size: 100 }
    })

    const mismatches = await validateFiles(plan, () => {})

    expect(mismatches).toEqual(['a.mp3'])
  })

  it('reports progress with an incrementing count, one per file', async () => {
    mockFs.promises.stat.mockResolvedValue({ size: 100 })
    const progressCalls: number[] = []

    await validateFiles(plan, (validatedFiles) => progressCalls.push(validatedFiles))

    expect(progressCalls).toEqual([1, 2])
  })
})

describe('deleteFiles', () => {
  const plan: PlannedMove = {
    files: ['a.mp3', 'b.mp3'],
    oldBoardData: OLD_BOARD_DATA,
    newBoardData: NEW_BOARD_DATA
  }

  it('deletes every old file', async () => {
    await deleteFiles(plan, () => {})

    expect(mockFs.promises.rm).toHaveBeenCalledWith(path.join(OLD_BOARD_DATA, 'a.mp3'))
    expect(mockFs.promises.rm).toHaveBeenCalledWith(path.join(OLD_BOARD_DATA, 'b.mp3'))
  })

  it('continues past a per-file failure rather than stopping or throwing', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockFs.promises.rm.mockImplementation(async (p: string) => {
      if (p === path.join(OLD_BOARD_DATA, 'a.mp3')) {
        throw new Error('locked')
      }
    })
    const progressCalls: number[] = []

    await expect(deleteFiles(plan, (deletedFiles) => progressCalls.push(deletedFiles))).resolves.not.toThrow()

    expect(mockFs.promises.rm).toHaveBeenCalledWith(path.join(OLD_BOARD_DATA, 'b.mp3'))
    expect(progressCalls).toEqual([1, 2])
    consoleSpy.mockRestore()
  })

  it('best-effort removes the now-empty old board-data directory', async () => {
    await deleteFiles(plan, () => {})

    expect(mockFs.promises.rm).toHaveBeenCalledWith(OLD_BOARD_DATA, { recursive: true, force: true })
  })

  it('does not throw even if removing the old board-data directory fails', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockFs.promises.rm.mockImplementation(async (p: string) => {
      if (p === OLD_BOARD_DATA) {
        throw new Error('not empty')
      }
    })

    await expect(deleteFiles(plan, () => {})).resolves.not.toThrow()
    consoleSpy.mockRestore()
  })
})
