import { Fragment } from 'react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { useShallow } from 'zustand/shallow'
import { AddIcon, CloseIcon } from '@renderer/assets/icons'
import { FormInput } from '../types'

/**
 * The button's aliases: one row per alias, with the alias on the left (suggesting the ones other
 * buttons already use, like tags) and this button's name for it on the right. Nothing is saved
 * until the button is, and rows left blank are dropped then.
 */
export function AliasInput() {
  const { control, register, formState } = useFormContext<FormInput>()
  const { fields, append, remove } = useFieldArray({ control, name: 'aliases' })
  const buttonName = useWatch({ control, name: 'request.name' })
  const suggestions = useAudioStore(useShallow((store) => store.getAliases()))

  return (
    <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
      {fields.map((field, index) => {
        const error = formState.errors.aliases?.[index]?.alias?.message
        return (
          <Fragment key={field.id}>
            <input
              className={`input w-full ${error ? 'input-error' : ''}`}
              placeholder="Alias, e.g. Game 1"
              aria-label="Alias"
              list="alias-suggestions"
              {...register(`aliases.${index}.alias`)}
            />
            <input
              className="input w-full"
              placeholder={buttonName || 'Name for this alias'}
              aria-label="Name for this alias"
              {...register(`aliases.${index}.name`)}
            />
            <button
              type="button"
              className="btn btn-ghost btn-square btn-sm"
              title="Remove this alias"
              aria-label="Remove this alias"
              onClick={() => remove(index)}
            >
              <CloseIcon className="w-4 h-4" />
            </button>
            {error && <p className="col-span-3 -mt-1 text-xs text-error">{error}</p>}
          </Fragment>
        )
      })}
      <button
        type="button"
        className="col-span-2 flex items-center justify-center gap-2 rounded-md border-2 border-dashed border-white/40 py-2 hover:border-secondary hover:text-secondary transition-colors"
        // Focuses the new row's alias field.
        onClick={() => append({ alias: '', name: '' })}
      >
        <AddIcon className="w-5 h-5" />
        Add alias
      </button>
      <datalist id="alias-suggestions">
        {suggestions.map((alias) => (
          <option key={alias} value={alias} />
        ))}
      </datalist>
    </div>
  )
}
