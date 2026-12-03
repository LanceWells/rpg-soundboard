import { KeyboardEvent, useEffect, useState } from 'react'
import type { AvatarSlot, Character } from 'src/apis/avatars/types'
import { DeleteIcon, LinkIcon } from '@renderer/assets/icons'
import { CharacterView } from '@renderer/avatar/characterView'
import { AvatarFrame, characterImageUrls, overlayUrl, slotForFrame } from '@renderer/avatar/frames'
import { ImageSlot } from './imageSlot'

/**
 * The image grid's layout: eyes down the side, mouth across the top.
 */
const rows: { label: string; slots: [AvatarSlot, AvatarSlot] }[] = [
  { label: 'Eyes open', slots: ['open', 'closed'] },
  { label: 'Eyes closed', slots: ['openBlink', 'closedBlink'] }
]

const slotLabels: Record<AvatarSlot, string> = {
  open: 'Eyes open, mouth open',
  closed: 'Eyes open, mouth closed',
  openBlink: 'Eyes closed, mouth open',
  closedBlink: 'Eyes closed, mouth closed'
}

/**
 * One character: its name, the overlay URL for OBS, a live preview, and its four images.
 */
export function CharacterCard(props: {
  character: Character
  frame: AvatarFrame
  autoFocusName: boolean
  onChange: (character: Character) => void
  onDelete: () => void
}) {
  const { character, frame, autoFocusName, onChange, onDelete } = props
  const [name, setName] = useState(character.name)
  const [busySlot, setBusySlot] = useState<AvatarSlot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  useEffect(() => setName(character.name), [character.name])

  const urls = characterImageUrls(character)
  const activeSlot = slotForFrame(urls, frame)
  const hasImages = activeSlot !== undefined

  const saveName = async () => {
    if (name.trim() === character.name) {
      setName(character.name)
      return
    }
    onChange(await window.avatars!.Rename({ id: character.id, name }))
  }

  const onNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur()
    } else if (e.key === 'Escape') {
      // Reverts without blurring: blurring here would run saveName straight away, before this
      // render's `name` is replaced, and save the very edit being thrown away.
      setName(character.name)
    }
  }

  const copyUrl = async () => {
    await window.avatars!.CopyText(overlayUrl(character.id))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const pickImage = async (slot: AvatarSlot, file: File) => {
    setError(null)
    setBusySlot(slot)
    try {
      const sourcePath = window.electronApi.getFilePath(file)
      onChange(await window.avatars!.SetImage({ id: character.id, slot, sourcePath }))
    } catch (err) {
      // IPC errors arrive as "Error invoking remote method '…': Error: <message>".
      setError(String(err instanceof Error ? err.message : err).replace(/^.*Error: /, ''))
    } finally {
      setBusySlot(null)
    }
  }

  return (
    <article className="flex flex-col gap-4 rounded-md bg-base-200 p-4 shadow-pixel-md">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="input flex-1 min-w-48 text-lg"
          value={name}
          aria-label="Character name"
          autoFocus={autoFocusName}
          onFocus={(e) => autoFocusName && e.currentTarget.select()}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={onNameKeyDown}
        />
        <button
          type="button"
          className="btn btn-secondary gap-2"
          onClick={copyUrl}
          title={overlayUrl(character.id)}
        >
          <LinkIcon className="w-5 h-5" />
          {copied ? 'Copied!' : 'Copy URL'}
        </button>
        {confirmingDelete ? (
          <div className="join">
            <button type="button" className="btn btn-error join-item" onClick={onDelete}>
              Delete {character.name}?
            </button>
            <button
              type="button"
              className="btn join-item"
              onClick={() => setConfirmingDelete(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-square text-error"
            title={`Delete ${character.name}`}
            onClick={() => setConfirmingDelete(true)}
          >
            <DeleteIcon className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <div
          className="w-48 h-48 shrink-0 rounded-md grid place-items-center"
          style={{
            // A checkerboard, so transparent parts of the art are visible.
            backgroundImage: 'repeating-conic-gradient(#3a3a3a 0 25%, #2c2c2c 0 50%)',
            backgroundSize: '20px 20px'
          }}
        >
          {hasImages ? (
            <CharacterView images={urls} frame={frame} className="w-full h-full" />
          ) : (
            <span className="text-sm opacity-60 px-4 text-center">
              Add a “mouth closed” image to get started
            </span>
          )}
        </div>

        <table className="border-separate border-spacing-x-4 border-spacing-y-2">
          <thead>
            <tr className="text-sm">
              <th />
              <th className="text-left font-normal">Mouth open</th>
              <th className="text-left font-normal">Mouth closed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th className="text-sm text-left font-normal pr-2">{row.label}</th>
                {row.slots.map((slot) => (
                  <td key={slot}>
                    <ImageSlot
                      label={slotLabels[slot]}
                      url={urls[slot]}
                      isActive={slot === activeSlot}
                      isBusy={busySlot === slot}
                      onPick={(file) => pickImage(slot, file)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </article>
  )
}
