import { useRef, ChangeEventHandler } from 'react'
import { useFieldArray } from 'react-hook-form'
import { FormInput } from '../types'
import { twMerge } from 'tailwind-merge'
import { SoundEffectEditableFields } from 'src/apis/audio/types/items'

/**
 * Props for {@link FileSelectInput}.
 */
export type FileSelectInputProps = {
  /**
   * Additional CSS classes to apply to the file input.
   */
  className?: string
  /**
   * Error message that, when present, applies an error style to the input.
   */
  error?: string
}

/**
 * File input that appends the selected audio files to the form's effects field array.
 */
export function FileSelectInput(props: FileSelectInputProps) {
  const { error, className } = props

  const fileInputRef = useRef<HTMLInputElement>(null)
  const effects = useFieldArray<FormInput>({
    name: 'request.effects'
  })

  const onAddFiles: ChangeEventHandler<HTMLInputElement> = (e) => {
    const files = Array.from(e.target.files ?? [])
    // Cleared, so the input doesn't keep showing what was last added (the list below shows what's
    // been added), and choosing the same file again still counts as a change.
    e.target.value = ''
    if (files.length === 0) {
      return
    }

    effects.append(
      files.map(
        (file) =>
          ({
            path: window.electronApi.getFilePath(file),
            volume: 100,
            name: file.name
          }) as SoundEffectEditableFields
      )
    )
  }

  return (
    <input
      ref={fileInputRef}
      type="file"
      multiple
      onChange={onAddFiles}
      accept="audio/*"
      className={twMerge(
        `
        file-input
        file-input-bordered
        ${error ? 'file-input-error' : ''}
      `,
        className
      )}
    />
  )
}
