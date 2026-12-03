import { ChangeEvent, useEffect, useRef, useState } from 'react'
import { PencilIcon } from '@renderer/assets/icons'

/**
 * One of a character's four images: a thumbnail (or "?" if it has none yet) and a button to choose
 * the file. Always the same size, image or not, so the grid never shifts.
 */
export function ImageSlot(props: {
  label: string
  url: string | undefined
  /**
   * Whether the character is showing this image right now.
   */
  isActive: boolean
  /**
   * Whether the chosen file is being copied in.
   */
  isBusy: boolean
  onPick: (file: File) => void
}) {
  const { label, url, isActive, isBusy, onPick } = props
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const isPicking = isPickerOpen || isBusy
  const wasPicking = useRef(false)

  // The picker reports a chosen file with `change`, and closing without one with `cancel` (which
  // React has no prop for).
  useEffect(() => {
    const input = inputRef.current
    const onCancel = () => setIsPickerOpen(false)
    input?.addEventListener('cancel', onCancel)
    return () => input?.removeEventListener('cancel', onCancel)
  }, [])

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    setIsPickerOpen(false)
    const file = e.target.files?.[0]
    // Cleared, so choosing the same file again still counts as a change.
    e.target.value = ''
    if (file) {
      onPick(file)
    }
  }
  // Stays lit for a moment after the picker closes, so it's clear which image was just chosen.
  const [isJustChosen, setIsJustChosen] = useState(false)

  useEffect(() => {
    if (!wasPicking.current || isPicking) {
      wasPicking.current = isPicking
      return
    }
    wasPicking.current = false
    setIsJustChosen(true)
    const fade = setTimeout(() => setIsJustChosen(false), 1500)

    // Put focus back on this button, so keyboard users carry on from where they were. On the next
    // frame: when the native picker closes, Chromium restores focus by itself, and would otherwise
    // undo this.
    const frame = requestAnimationFrame(() =>
      buttonRef.current?.focus({ focusVisible: true } as FocusOptions)
    )
    return () => {
      clearTimeout(fade)
      cancelAnimationFrame(frame)
    }
  }, [isPicking])

  return (
    <div
      className={`
        flex items-center gap-2 rounded-lg p-1 -m-1 outline-2 transition-[background-color,outline-color] duration-500
        ${isPicking || isJustChosen ? 'bg-accent/20 outline-accent' : 'outline-transparent'}
      `}
    >
      <div
        className={`
          relative w-16 h-16 shrink-0 rounded-md bg-base-300 overflow-hidden
          ${isActive ? 'ring-2 ring-secondary' : ''}
        `}
        title={url ? label : `${label}: no image yet`}
      >
        {url ? (
          <img
            src={url}
            alt={label}
            className="absolute inset-0 w-full h-full object-contain"
            draggable={false}
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-2xl opacity-40">?</span>
        )}
      </div>
      <button
        ref={buttonRef}
        type="button"
        className={`btn btn-sm btn-square shrink-0 ${isPicking ? 'btn-accent' : ''}`}
        title={`Choose image: ${label}`}
        aria-label={`Choose image: ${label}`}
        aria-busy={isPicking}
        // Not `disabled` while picking: a disabled button loses focus, and focus is how this shows
        // which image is being chosen.
        onClick={() => {
          if (!isPicking) {
            setIsPickerOpen(true)
            inputRef.current?.click()
          }
        }}
      >
        {isPicking ? (
          <span className="loading loading-spinner loading-xs" />
        ) : (
          <PencilIcon className="w-4 h-4" />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="hidden"
        tabIndex={-1}
        onChange={onChange}
      />
    </div>
  )
}
