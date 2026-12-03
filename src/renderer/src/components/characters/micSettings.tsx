import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/shallow'
import { useMicStore } from '@renderer/stores/mic/micStore'
import { AudioOutputDevice, listAudioInputDevices } from '@renderer/utils/audioDevices'

const minDb = -90

const toPercent = (db: number) => Math.min(100, Math.max(0, ((db - minDb) / -minDb) * 100))

/**
 * The microphone that animates every character: which device to listen to, its live level, and
 * how loud counts as talking.
 */
export function MicSettings() {
  const {
    deviceId,
    thresholdDb,
    attackMs,
    levelDb,
    isTalking,
    error,
    setDeviceId,
    setThresholdDb,
    setAttackMs
  } = useMicStore(
    useShallow((s) => ({
      deviceId: s.deviceId,
      thresholdDb: s.thresholdDb,
      attackMs: s.attackMs,
      levelDb: s.levelDb,
      isTalking: s.isTalking,
      error: s.error,
      setDeviceId: s.setDeviceId,
      setThresholdDb: s.setThresholdDb,
      setAttackMs: s.setAttackMs
    }))
  )
  const [devices, setDevices] = useState<AudioOutputDevice[]>([])

  useEffect(() => {
    listAudioInputDevices().then(setDevices)
  }, [])

  return (
    <section className="flex flex-col gap-3 rounded-md bg-base-200 p-4 shadow-pixel-md">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          Microphone
          <select
            className="select select-sm w-72"
            value={deviceId ?? ''}
            onChange={(e) => setDeviceId(e.target.value || null)}
          >
            <option value="">System default</option>
            {devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <span className={`badge ${isTalking ? 'badge-secondary' : 'badge-ghost'}`}>
          {isTalking ? 'Talking' : 'Quiet'}
        </span>
      </div>

      <div
        className="relative h-4 rounded-md bg-base-300 overflow-hidden"
        title={`Level ${levelDb.toFixed(0)} dB`}
      >
        <div
          className={`h-full transition-[width] duration-75 ${isTalking ? 'bg-secondary' : 'bg-base-content/40'}`}
          style={{ width: `${toPercent(levelDb)}%` }}
        />
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-accent"
          style={{ left: `${toPercent(thresholdDb)}%` }}
        />
      </div>

      <label className="flex items-center gap-3 text-sm">
        Talking threshold
        <input
          type="range"
          className="range range-xs range-accent flex-1"
          min={minDb}
          max={0}
          value={thresholdDb}
          onChange={(e) => setThresholdDb(Number(e.target.value))}
        />
        <span className="w-14 text-right">{thresholdDb} dB</span>
      </label>
      <label className="flex items-center gap-3 text-sm">
        Ignore sounds shorter than
        <input
          type="range"
          className="range range-xs range-accent flex-1"
          min={0}
          max={1000}
          step={50}
          value={attackMs}
          onChange={(e) => setAttackMs(Number(e.target.value))}
        />
        <span className="w-14 text-right">{(attackMs / 1000).toFixed(2)}s</span>
      </label>
      <p className="text-xs opacity-60">
        Characters open their mouths once the level stays past the line for longer than the time
        above, so pops and clicks are ignored. A longer time ignores more, but mouths open that much
        later.
      </p>
      {error && <p className="text-sm text-error">Couldn’t open the microphone: {error}</p>}
    </section>
  )
}
