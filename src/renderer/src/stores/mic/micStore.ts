import { create } from 'zustand'
import type { MicSettings } from 'src/apis/avatars/types'
import { debounce } from '@renderer/utils/debounce'

/**
 * The mic used to make characters talk: its saved settings and its live state. Shared between
 * `useMicMonitor`, which listens to the mic and writes the level here, and the mic settings on
 * the Characters page, which show the level and change the settings.
 */

const saveDelayMs = 400

export type MicStore = MicSettings & {
  /**
   * Whether the saved settings have been loaded. The mic isn't opened until they have, so it
   * doesn't briefly open the wrong device.
   */
  isLoaded: boolean
  /**
   * The current level in dBFS (0 is the loudest possible; silence is around -90).
   */
  levelDb: number
  isTalking: boolean
  error: string | null
  load: () => Promise<void>
  setDeviceId: (deviceId: string | null) => void
  setThresholdDb: (thresholdDb: number) => void
  setAttackMs: (attackMs: number) => void
}

/**
 * Saves the mic settings shortly after the last change, so dragging the slider doesn't write to
 * disk on every step.
 */
const saveSoon = debounce((get: () => MicStore) => {
  const { deviceId, thresholdDb, attackMs } = get()
  window.avatars?.SetMic({ deviceId, thresholdDb, attackMs })
}, saveDelayMs)

/**
 * Only until the saved settings load (the mic isn't opened before then). A copy rather than an
 * import of `DefaultMicSettings`: the renderer can only import types from `src/apis`, not values.
 */
const initialMicSettings: MicSettings = { deviceId: null, thresholdDb: -45, attackMs: 250 }

export const useMicStore = create<MicStore>((set, get) => ({
  ...initialMicSettings,
  isLoaded: false,
  levelDb: -100,
  isTalking: false,
  error: null,
  load: async () => {
    const state = await window.avatars?.GetAll()
    set({ ...state?.mic, isLoaded: true })
  },
  setDeviceId: (deviceId) => {
    set({ deviceId })
    saveSoon(get)
  },
  setThresholdDb: (thresholdDb) => {
    set({ thresholdDb })
    saveSoon(get)
  },
  setAttackMs: (attackMs) => {
    set({ attackMs })
    saveSoon(get)
  }
}))
