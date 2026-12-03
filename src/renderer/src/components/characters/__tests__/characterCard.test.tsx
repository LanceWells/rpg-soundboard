import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import type { Character, CharacterID } from 'src/apis/avatars/types'
import { CharacterCard } from '../characterCard'

vi.mock('@renderer/assets/icons', () => ({
  DeleteIcon: () => null,
  LinkIcon: () => null,
  PencilIcon: () => null
}))

// Lets React know updates are wrapped in act(), as a test renderer would.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const character: Character = { id: 'chr-1' as CharacterID, name: 'Goblin', images: {} }
let container: HTMLDivElement
let root: Root
let rename: ReturnType<typeof vi.fn>

beforeEach(() => {
  rename = vi.fn(async (req: { id: CharacterID; name: string }) => ({ ...character, name: req.name }))
  window.avatars = { Rename: rename } as unknown as typeof window.avatars
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(
      <CharacterCard
        character={character}
        frame="closed"
        autoFocusName={false}
        onChange={() => {}}
        onDelete={() => {}}
      />
    )
  })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function nameInput() {
  return container.querySelector<HTMLInputElement>('input[aria-label="Character name"]')!
}

/**
 * Types into the name field the way React notices: through the native value setter, then `input`.
 */
function typeName(value: string) {
  const input = nameInput()
  act(() => {
    input.focus()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function press(key: string) {
  act(() => {
    nameInput().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
}

describe('CharacterCard name', () => {
  it('throws the edit away on Escape, even once focus leaves', async () => {
    typeName('Hobgoblin')
    press('Escape')
    expect(nameInput().value).toBe('Goblin')

    await act(async () => nameInput().blur())

    expect(rename).not.toHaveBeenCalled()
  })

  it('saves the edit on Enter', async () => {
    typeName('Hobgoblin')
    await act(async () => press('Enter'))

    expect(rename).toHaveBeenCalledWith({ id: 'chr-1', name: 'Hobgoblin' })
  })
})
