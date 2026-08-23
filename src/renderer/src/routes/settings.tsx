import { ProgressState, useSettingsStore } from '@renderer/stores/settings/settingsStore'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'

export const Route = createFileRoute('/settings')({
  component: RouteComponent
})

export type FormInput = {
  dataPath: string
}

function RouteComponent() {
  const [error, setError] = useState<string | null>(null)
  const { isMoving, update } = useSettingsStore()

  useEffect(() => {
    return window.settings.OnUpdateSettingsProgress((newProgress) => update(newProgress))
  }, [])

  const methods = useForm<FormInput>({
    defaultValues: async () => {
      const settings = await window.settings.FetchSettings()
      return {
        dataPath: settings.audioStorageFolder
      }
    }
  })

  const onSubmit = async (data: FormInput) => {
    setError(null)

    try {
      const currentSettings = await window.settings.FetchSettings()
      await window.settings.UpdateSettings({
        ...currentSettings,
        audioStorageFolder: data.dataPath
      })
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
      `}
    >
      <h1 className="text-2xl text-center mb-4">Settings</h1>
      <form
        className={`
          flex
          flex-col
          gap-4
          items-center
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
        <input type="submit" disabled={isMoving} className="btn btn-primary" value="Save" />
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
