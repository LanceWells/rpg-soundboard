import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { MoveSoundsProgress } from 'src/apis/settings/types/moveSounds'

export const Route = createFileRoute('/settings')({
  component: RouteComponent
})

export type FormInput = {
  dataPath: string
}

const ACTIVE_PHASES: MoveSoundsProgress['phase'][] = ['copying', 'validating', 'deleting']

function RouteComponent() {
  const [progress, setProgress] = useState<MoveSoundsProgress | null>(null)
  const [error, setError] = useState<string | null>(null)

  const methods = useForm<FormInput>({
    defaultValues: async () => {
      const settings = await window.settings.FetchSettings()
      return {
        dataPath: settings.audioStorageFolder
      }
    }
  })

  useEffect(() => {
    return window.settings.OnUpdateSettingsProgress(setProgress)
  }, [])

  const isMoving = progress !== null && ACTIVE_PHASES.includes(progress.phase)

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
            className="btn"
          >
            Browse...
          </button>
        </div>
        <input type="submit" disabled={isMoving} className="btn btn-primary" value="Save" />
        {progress && (isMoving || progress.phase === 'complete') && (
          <MoveProgress progress={progress} />
        )}
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}

type MoveProgressProps = {
  progress: MoveSoundsProgress
}

/**
 * Shows a phase + file-count readout while a sound-file move (triggered by changing
 * `audioStorageFolder`) is in flight, or a brief confirmation once it's done.
 */
function MoveProgress(props: MoveProgressProps) {
  const { progress } = props

  if (progress.phase === 'complete') {
    return <p>Done - moved {progress.totalFiles} sound file(s) to the new folder.</p>
  }

  const count =
    progress.phase === 'copying'
      ? progress.copiedFiles
      : progress.phase === 'validating'
        ? progress.validatedFiles
        : progress.deletedFiles

  return (
    <p>
      {progress.phase} sound files: {count} / {progress.totalFiles}
    </p>
  )
}
