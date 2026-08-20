import { createFileRoute } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'

export const Route = createFileRoute('/settings')({
  component: RouteComponent
})

export type FormInput = {
  dataPath: string
}

function RouteComponent() {
  const methods = useForm<FormInput>({
    defaultValues: async () => {
      const settings = await window.settings.FetchSettings()
      return {
        dataPath: settings.audioStorageFolder
      }
    }
  })

  const onSubmit = async (data: FormInput) => {
    const currentSettings = await window.settings.FetchSettings()
    await window.settings.UpdateSettings({
      ...currentSettings,
      audioStorageFolder: data.dataPath
    })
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
      <form onSubmit={methods.handleSubmit(onSubmit)}>
        <input type="file" webkitdirectory="" {...methods.register('dataPath')} />
      </form>
    </div>
  )
}
