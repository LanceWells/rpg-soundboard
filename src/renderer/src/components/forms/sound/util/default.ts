import { AliasRow, ColorOptions, FormInput, GroupFormInput, SequenceFormInput } from '../types'
import { ISoundGroup, SoundGroupSequence, SoundGroupSource } from 'src/apis/audio/types/items'
import { produce } from 'immer'

/**
 * Returns a blank {@link GroupFormInput} with sensible default icon and empty effects.
 */
export function newDefaultGroupRequest(): GroupFormInput {
  return {
    type: 'group',
    request: {
      effects: [],
      icon: {
        foregroundColor: ColorOptions['white'],
        name: 'moon',
        type: 'svg'
      },
      name: '',
      tags: [],
      type: 'source',
      variant: 'Default'
    },
    aliases: []
  }
}

/**
 * Returns a blank {@link SequenceFormInput} with sensible default icon and empty sequence.
 */
export function newDefaultSequenceRequest(): SequenceFormInput {
  return {
    type: 'sequence',
    request: {
      icon: {
        foregroundColor: ColorOptions['white'],
        name: 'moon',
        type: 'svg'
      },
      name: '',
      tags: [],
      sequence: []
    },
    aliases: []
  }
}

/**
 * Converts an existing {@link ISoundGroup} into a {@link FormInput} suitable for pre-populating the edit form.
 */
export function copyGroupForRequest(group: ISoundGroup): FormInput {
  switch (group.type) {
    case 'source': {
      const groupCopy = produce(group as SoundGroupSource, (draft) => draft)
      return {
        type: 'group',
        request: groupCopy,
        aliases: aliasRowsFrom(group.aliases)
      }
    }
    case 'sequence': {
      const groupCopy = produce(group as SoundGroupSequence, (draft) => draft)
      return {
        type: 'sequence',
        request: groupCopy,
        aliases: aliasRowsFrom(group.aliases)
      }
    }
  }
}

/**
 * A button's aliases as rows for the aliases editor.
 */
export function aliasRowsFrom(aliases: Record<string, string> | undefined): AliasRow[] {
  return Object.entries(aliases ?? {}).map(([alias, name]) => ({ alias, name }))
}

/**
 * The aliases editor's rows as a button's aliases. Both sides are trimmed, and rows missing either
 * are dropped. `undefined` when none are left, so buttons without aliases stay as they were.
 */
export function aliasesFromRows(rows: AliasRow[]): Record<string, string> | undefined {
  const entries = rows
    .map((row) => [row.alias.trim(), row.name.trim()] as const)
    .filter(([alias, name]) => alias !== '' && name !== '')
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}
