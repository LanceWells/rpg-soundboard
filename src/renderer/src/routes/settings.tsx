import { ProgressState, useSettingsStore } from '@renderer/stores/settings/settingsStore'
import { applyOutputDeviceSettings } from '@renderer/rpgAudioEngine/applyOutputDevices'
import { AudioOutputDevice, listAudioOutputDevices } from '@renderer/utils/audioDevices'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'

export const Route = createFileRoute('/settings')({
  component: RouteComponent
})

export type FormInput = {
  dataPath: string
  // `<select>` values are always strings - the system-default sentinel is `''`, converted to/from
  // `null` at the settings-object boundary (see onSubmit).
  outputDeviceId: string
  previewOutputDeviceId: string
}

type DeviceSettings = {
  outputDeviceId: string
  previewOutputDeviceId: string
}

function RouteComponent() {
  const [error, setError] = useState<string | null>(null)
  const [outputDevices, setOutputDevices] = useState<AudioOutputDevice[]>([])
  const [savedDeviceSettings, setSavedDeviceSettings] = useState<DeviceSettings | null>(null)
  const { isMoving, update } = useSettingsStore()
  const nav = useNavigate()

  useEffect(() => {
    return window.settings.OnUpdateSettingsProgress((newProgress) => update(newProgress))
  }, [])

  useEffect(() => {
    listAudioOutputDevices().then(setOutputDevices)
  }, [])

  const methods = useForm<FormInput>({
    defaultValues: async () => {
      const settings = await window.settings.FetchSettings()
      const deviceSettings: DeviceSettings = {
        outputDeviceId: settings.outputDeviceId ?? '',
        previewOutputDeviceId: settings.previewOutputDeviceId ?? ''
      }
      setSavedDeviceSettings(deviceSettings)
      return {
        dataPath: settings.audioStorageFolder,
        ...deviceSettings
      }
    }
  })

  // The device <select>s are uncontrolled (bound via register()), so a value only "sticks" once a
  // matching <option> exists in the DOM. `listAudioOutputDevices()` has to spin up a media stream
  // to unlock device labels, so it routinely resolves after the (single, near-instant) settings
  // fetch above - if the saved device ID gets applied before its <option> exists, the browser
  // silently falls back to the first option ("System default") and it never gets reapplied. Once
  // both pieces of data are in, explicitly (re-)apply the saved selection - unless the user's
  // already changed it, in which case leave their choice alone.
  useEffect(() => {
    if (savedDeviceSettings === null || outputDevices.length === 0) {
      return
    }

    if (!methods.formState.dirtyFields.outputDeviceId) {
      methods.setValue('outputDeviceId', savedDeviceSettings.outputDeviceId)
    }
    if (!methods.formState.dirtyFields.previewOutputDeviceId) {
      methods.setValue('previewOutputDeviceId', savedDeviceSettings.previewOutputDeviceId)
    }
  }, [outputDevices, savedDeviceSettings])

  const onSubmit = async (data: FormInput) => {
    setError(null)

    try {
      const currentSettings = await window.settings.FetchSettings()
      await window.settings.UpdateSettings({
        ...currentSettings,
        audioStorageFolder: data.dataPath,
        outputDeviceId: data.outputDeviceId || null,
        previewOutputDeviceId: data.previewOutputDeviceId || null
      })
      await applyOutputDeviceSettings()
      nav({ to: '/' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to move sound files.')
    }
  }

  const onBrowse = async () => {
    // A `<input type="file" webkitdirectory">` only ever hands back the *files* found inside a
    // folder (never the folder itself, and never anything for an empty one) - the native dialog
    // is the only way to reliably get an arbitrary folder's path, empty or not.
    const folder = await window.electronApi.pickFolder()
    if (folder !== null) {
      methods.setValue('dataPath', folder, { shouldDirty: true })
    }
  }

  return (
    <div
      className={`
        p-8
        h-dvh
        max-h-dvh
        overflow-hidden
        relative
        grid
        grid-rows-[min-content_1fr]
        justify-center
      `}
    >
      <h1 className="text-2xl text-center mb-4">Settings</h1>
      <form
        className={`
          flex
          flex-col
          gap-4
          items-center
          w-96
        `}
        onSubmit={methods.handleSubmit(onSubmit)}
      >
        <div className="flex gap-2 w-full">
          <input type="text" readOnly {...methods.register('dataPath')} className="input w-full" />
          <button
            type="button"
            disabled={isMoving}
            onClick={onBrowse}
            className="btn btn-secondary"
          >
            Browse...
          </button>
        </div>
        <label className="flex flex-col gap-1 w-full">
          Output device
          <select {...methods.register('outputDeviceId')} className="select w-full">
            <option value="">System default</option>
            {outputDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 w-full">
          Preview device
          <select {...methods.register('previewOutputDeviceId')} className="select w-full">
            <option value="">System default</option>
            {outputDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <input
          type="submit"
          disabled={isMoving}
          className="btn btn-primary w-48"
          value="Save Settings"
        />
        <MoveProgressContainer />
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}

/**
 * Shows a phase + file-count readout while a sound-file move (triggered by changing
 * `audioStorageFolder`) is in flight, or a brief confirmation once it's done.
 */
function MoveProgressContainer() {
  const { phase, allStates } = useSettingsStore()

  if (phase === 'noop') {
    return null
  }

  if (phase === 'complete') {
    return <p>Done - moved file(s) to the new folder.</p>
  }

  return (
    <div className="flex flex-col w-96 items-center gap-2">
      <MoveProgress progress={allStates.copying} title="Copied Files" />
      <MoveProgress progress={allStates.validating} title="Validated Files" />
      <MoveProgress progress={allStates.deleting} title="Deleted Files" />
    </div>
  )
}

type MoveProgressProps = {
  title: string
  progress: ProgressState
}

function MoveProgress(props: MoveProgressProps) {
  const { title, progress } = props

  const progressText = progress.isDone ? '(Done!)' : `(${progress.amount} / ${progress.total})`

  return (
    <div
      className={`
        grid
        items-baseline
        gap-x-4
        w-full
        grid-cols-[1fr_24px]
        [grid-template-areas:"text_text"_"progress_status"]
    `}
    >
      <p className="[grid-area:text]">
        {title} {progressText}
      </p>
      <MoveProgressBar progress={progress} />
    </div>
  )
}

type MoveProgressBarProps = {
  progress: ProgressState
}

function MoveProgressBar(props: MoveProgressBarProps) {
  const { progress } = props
  if (progress.isDone) {
    return (
      <>
        <progress className="progress [grid-area:progress]" value={100} max="100" />
        <span className={`[grid-area:status]`}>✅</span>
      </>
    )
  }

  const percentage = (progress.amount / progress.total) * 100
  return (
    <>
      <progress className="progress [grid-area:progress]" value={percentage} max="100" />
      <span className={`[grid-area:status]`}>⌛</span>
    </>
  )
}
