import { describe, it, expect, beforeEach } from 'vitest'
import { useSettingsStore } from '../settingsStore'
import type { MoveSoundsProgress } from 'src/apis/settings/types/moveSounds'

function makeProgress(overrides: Partial<MoveSoundsProgress> = {}): MoveSoundsProgress {
  return {
    phase: 'copying',
    totalFiles: 0,
    copiedFiles: 0,
    validatedFiles: 0,
    deletedFiles: 0,
    ...overrides
  }
}

beforeEach(() => {
  useSettingsStore.setState({
    phase: 'noop',
    allStates: {
      copying: { isDone: false, amount: 0, total: 0 },
      validating: { isDone: false, amount: 0, total: 0 },
      deleting: { isDone: false, amount: 0, total: 0 }
    },
    isMoving: false
  })
})

describe('useSettingsStore.update()', () => {
  it('leaves isMoving false for a noop push (no file move was needed)', () => {
    useSettingsStore.getState().update(makeProgress({ phase: 'noop' }))

    expect(useSettingsStore.getState().isMoving).toBe(false)
    expect(useSettingsStore.getState().phase).toBe('noop')
  })

  it('sets isMoving true once a real move starts copying', () => {
    useSettingsStore.getState().update(makeProgress({ phase: 'copying', totalFiles: 5 }))

    expect(useSettingsStore.getState().isMoving).toBe(true)
  })

  it('resets isMoving back to false once a real move completes', () => {
    useSettingsStore.getState().update(makeProgress({ phase: 'copying', totalFiles: 5 }))
    useSettingsStore.getState().update(makeProgress({ phase: 'complete', totalFiles: 5 }))

    expect(useSettingsStore.getState().isMoving).toBe(false)
  })
})
