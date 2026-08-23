import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { SettingsStorageStructureV1 } from '../structure/v1'
import type { PlannedMove } from '../methods/moveSounds'
import type { MoveSoundsProgress } from '../types/moveSounds'

// vi.hoisted ensures these are accessible from mock factories (which are hoisted above imports).
const mockState = vi.hoisted<{
  config: SettingsStorageStructureV1
  callOrder: string[]
}>(() => ({
  config: {
    audioStorageFolder: 'C:\\old',
    copyFilesToStorage: true,
    soundtrackVolumeModifier: 0.25,
    outputDeviceId: null,
    previewOutputDeviceId: null,
    version: 1
  },
  callOrder: []
}))

vi.mock('../config', () => ({
  SettingsConfig: {
    get Config() {
      return mockState.config
    },
    set Config(newConfig: SettingsStorageStructureV1) {
      mockState.callOrder.push('commit')
      mockState.config = newConfig
    }
  }
}))

vi.mock('../methods/moveSounds', () => ({
  planMove: vi.fn(),
  copyFiles: vi.fn(async () => {
    mockState.callOrder.push('copyFiles')
  }),
  validateFiles: vi.fn(async () => {
    mockState.callOrder.push('validateFiles')
    return []
  }),
  deleteFiles: vi.fn(async () => {
    mockState.callOrder.push('deleteFiles')
  })
}))

import { settingsApi } from '../api'
import { planMove, copyFiles, validateFiles, deleteFiles } from '../methods/moveSounds'

const mockPlanMove = planMove as ReturnType<typeof vi.fn>
const mockCopyFiles = copyFiles as ReturnType<typeof vi.fn>
const mockValidateFiles = validateFiles as ReturnType<typeof vi.fn>
const mockDeleteFiles = deleteFiles as ReturnType<typeof vi.fn>

const PLAN: PlannedMove = {
  files: ['a.mp3', 'b.mp3'],
  oldBoardData: 'C:\\old\\board-data',
  newBoardData: 'C:\\new\\board-data'
}

const newSettings: SettingsStorageStructureV1 = {
  audioStorageFolder: 'C:\\new',
  copyFilesToStorage: true,
  soundtrackVolumeModifier: 0.25,
  outputDeviceId: null,
  previewOutputDeviceId: null,
  version: 1
}

beforeEach(() => {
  vi.clearAllMocks()
  mockState.callOrder = []
  mockState.config = {
    audioStorageFolder: 'C:\\old',
    copyFilesToStorage: true,
    soundtrackVolumeModifier: 0.25,
    outputDeviceId: null,
    previewOutputDeviceId: null,
    version: 1
  }
})

describe('UpdateSettings() - move required', () => {
  beforeEach(() => {
    mockPlanMove.mockResolvedValue(PLAN)
  })

  it('copies, validates, commits, then deletes - in exactly that order', async () => {
    await settingsApi.UpdateSettings(newSettings)

    expect(mockState.callOrder).toEqual(['copyFiles', 'validateFiles', 'commit', 'deleteFiles'])
  })

  it('reports progress phases in order: copying, validating, deleting, complete', async () => {
    const phases: MoveSoundsProgress['phase'][] = []

    await settingsApi.UpdateSettings(newSettings, (progress) => phases.push(progress.phase))

    const distinctPhases = phases.filter((phase, i) => phase !== phases[i - 1])
    expect(distinctPhases).toEqual(['copying', 'validating', 'deleting', 'complete'])
  })

  it('commits the new settings', async () => {
    await settingsApi.UpdateSettings(newSettings)

    expect(mockState.config).toEqual(newSettings)
  })
})

describe('UpdateSettings() - validation failure', () => {
  beforeEach(() => {
    mockPlanMove.mockResolvedValue(PLAN)
    mockValidateFiles.mockImplementation(async () => {
      mockState.callOrder.push('validateFiles')
      return ['a.mp3']
    })
  })

  it('rejects', async () => {
    await expect(settingsApi.UpdateSettings(newSettings)).rejects.toThrow()
  })

  it('never commits the new settings', async () => {
    await settingsApi.UpdateSettings(newSettings).catch(() => {})

    expect(mockState.config.audioStorageFolder).toBe('C:\\old')
  })

  it('never deletes the old files', async () => {
    await settingsApi.UpdateSettings(newSettings).catch(() => {})

    expect(mockDeleteFiles).not.toHaveBeenCalled()
  })

  it('reports a failed phase with an error message', async () => {
    const progressUpdates: MoveSoundsProgress[] = []

    await settingsApi.UpdateSettings(newSettings, (p) => progressUpdates.push(p)).catch(() => {})

    const last = progressUpdates[progressUpdates.length - 1]
    expect(last.phase).toBe('failed')
    expect(last.error).toBeTruthy()
  })
})

describe('UpdateSettings() - copy failure', () => {
  beforeEach(() => {
    mockPlanMove.mockResolvedValue(PLAN)
    mockCopyFiles.mockImplementation(async () => {
      mockState.callOrder.push('copyFiles')
      throw new Error('disk full')
    })
  })

  it('rejects and never validates, commits, or deletes', async () => {
    await expect(settingsApi.UpdateSettings(newSettings)).rejects.toThrow('disk full')

    expect(mockValidateFiles).not.toHaveBeenCalled()
    expect(mockDeleteFiles).not.toHaveBeenCalled()
    expect(mockState.config.audioStorageFolder).toBe('C:\\old')
  })
})

describe('UpdateSettings() - no move needed', () => {
  beforeEach(() => {
    mockPlanMove.mockResolvedValue(null)
  })

  it('commits the new settings without touching the filesystem', async () => {
    await settingsApi.UpdateSettings(newSettings)

    expect(mockState.config).toEqual(newSettings)
    expect(mockCopyFiles).not.toHaveBeenCalled()
    expect(mockValidateFiles).not.toHaveBeenCalled()
    expect(mockDeleteFiles).not.toHaveBeenCalled()
  })

  it('reports a single noop progress update', async () => {
    const progressUpdates: MoveSoundsProgress[] = []

    await settingsApi.UpdateSettings(newSettings, (p) => progressUpdates.push(p))

    expect(progressUpdates).toEqual([
      { phase: 'noop', totalFiles: 0, copiedFiles: 0, validatedFiles: 0, deletedFiles: 0 }
    ])
  })
})

describe('FetchSettings()', () => {
  it('returns a clone of the current settings', () => {
    const result = settingsApi.FetchSettings()

    expect(result).toEqual(mockState.config)
    expect(result).not.toBe(mockState.config)
  })
})

describe('UpdateSettings() - output device settings', () => {
  beforeEach(() => {
    mockPlanMove.mockResolvedValue(null)
  })

  it('round-trips outputDeviceId and previewOutputDeviceId', async () => {
    await settingsApi.UpdateSettings({
      ...newSettings,
      outputDeviceId: 'device-a',
      previewOutputDeviceId: 'device-b'
    })

    expect(mockState.config.outputDeviceId).toBe('device-a')
    expect(mockState.config.previewOutputDeviceId).toBe('device-b')
  })
})
