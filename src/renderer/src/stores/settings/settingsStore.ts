import { MoveSoundsPhase, MoveSoundsProgress } from 'src/apis/settings/types/moveSounds'
import { create } from 'zustand'

export type ProgressIncomplete = {
  isDone: false
  total: number
  amount: number
}

export type ProgressComplete = {
  isDone: true
}

export type ProgressState = ProgressIncomplete | ProgressComplete

export type AllProgressStates = {
  copying: ProgressState
  validating: ProgressState
  deleting: ProgressState
}

export interface SettingsStore {
  phase: MoveSoundsPhase
  allStates: AllProgressStates
  isMoving: boolean
  update: (newProgress: MoveSoundsProgress) => void
}

const PhaseStageProgress: Record<MoveSoundsPhase, number> = {
  noop: 0,
  copying: 1,
  validating: 2,
  deleting: 3,
  complete: 4,
  failed: -1
}

export const useSettingsStore = create<SettingsStore>((set) => ({
  phase: 'noop',
  allStates: {
    copying: {
      isDone: false,
      amount: 0,
      total: 0
    },
    deleting: {
      isDone: false,
      amount: 0,
      total: 0
    },
    validating: {
      isDone: false,
      amount: 0,
      total: 0
    }
  },
  isMoving: false,
  update(newProgress) {
    const copyingState: ProgressState =
      PhaseStageProgress[newProgress.phase] <= PhaseStageProgress['copying']
        ? {
            isDone: false,
            amount: newProgress.copiedFiles,
            total: newProgress.totalFiles
          }
        : {
            isDone: true
          }

    const validatingState: ProgressState =
      PhaseStageProgress[newProgress.phase] <= PhaseStageProgress['validating']
        ? {
            isDone: false,
            amount: newProgress.validatedFiles,
            total: newProgress.totalFiles
          }
        : {
            isDone: true
          }

    const deletingState: ProgressState =
      PhaseStageProgress[newProgress.phase] <= PhaseStageProgress['deleting']
        ? {
            isDone: false,
            amount: newProgress.deletedFiles,
            total: newProgress.totalFiles
          }
        : {
            isDone: true
          }

    set({
      phase: newProgress.phase,
      allStates: {
        copying: copyingState,
        deleting: deletingState,
        validating: validatingState
      },
      isMoving: !copyingState.isDone || !deletingState.isDone || !validatingState.isDone
    })
  }
}))
