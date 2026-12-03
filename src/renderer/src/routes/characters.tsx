import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import type { Character, CharacterID } from 'src/apis/avatars/types'
import { AddIcon } from '@renderer/assets/icons'
import { useAvatarEvents } from '@renderer/avatar/useAvatarEvents'
import { CharacterCard } from '@renderer/components/characters/characterCard'
import { MicSettings } from '@renderer/components/characters/micSettings'

export const Route = createFileRoute('/characters')({
  component: CharactersRoute
})

/**
 * Characters for OBS: each one gets its own overlay URL, and every character's mouth moves while
 * the user talks.
 */
function CharactersRoute() {
  const [characters, setCharacters] = useState<Character[]>([])
  const [createdID, setCreatedID] = useState<CharacterID | null>(null)

  const reload = useCallback(async () => {
    const state = await window.avatars!.GetAll()
    setCharacters(state.characters)
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  // The same events the overlays get, so every preview here moves exactly as it will in OBS.
  const { frame } = useAvatarEvents()

  const create = async () => {
    const character = await window.avatars!.Create({ name: 'New character' })
    setCharacters((prev) => [...prev, character])
    setCreatedID(character.id)
  }

  const replace = (updated: Character) =>
    setCharacters((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))

  const remove = async (id: CharacterID) => {
    await window.avatars!.Delete({ id })
    setCharacters((prev) => prev.filter((c) => c.id !== id))
  }

  return (
    <div className="p-8 h-dvh max-h-dvh overflow-auto">
      <div className="mx-auto max-w-4xl flex flex-col gap-6">
        <div>
          <h1 className="text-2xl">Characters</h1>
          <p className="text-sm opacity-70">
            Add each character to OBS as a Browser Source using its URL.
          </p>
        </div>

        <MicSettings />

        {characters.map((character) => (
          <CharacterCard
            key={character.id}
            character={character}
            frame={frame}
            autoFocusName={character.id === createdID}
            onChange={replace}
            onDelete={() => remove(character.id)}
          />
        ))}

        <button
          type="button"
          className="self-start flex items-center gap-3 rounded-md border-2 border-dashed border-white/40 px-4 py-3 hover:border-secondary hover:text-secondary transition-colors"
          onClick={create}
        >
          <AddIcon className="w-6 h-6" />
          New character
        </button>
      </div>
    </div>
  )
}
