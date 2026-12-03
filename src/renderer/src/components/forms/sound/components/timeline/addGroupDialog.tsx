import { JSX, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import fuse from 'fuse.js'
import { AddIcon, CloseIcon } from '@renderer/assets/icons'
import VirtualizedSearch from '@renderer/components/icon/virtualizedSearch'
import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { GroupID } from 'src/apis/audio/types/groups'
import { ISoundGroup } from 'src/apis/audio/types/items'
import { AddGroupResult, AddGroupResultProps } from './addGroupResult'

/**
 * Props for {@link AddGroupDialog}.
 */
export type AddGroupDialogProps = {
  /**
   * Called with the group the user picked.
   */
  onAdd: (group: ISoundGroup) => void
}

/**
 * The timeline's "Add" button, and the searchable dialog it opens for picking a group to append.
 * Only source groups can be added: sequences can't be nested.
 */
export function AddGroupDialog(props: AddGroupDialogProps) {
  const { onAdd } = props
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const groups = useAudioStore((store) => store.groups)
  // The search is only mounted while the dialog is open. Otherwise its results would re-render
  // with the timeline (e.g. on every step of a drag) while nobody can see them. It also means each
  // opening starts with an empty search.
  const [isOpen, setIsOpen] = useState(false)

  // Search results are cached by VirtualizedSearch until the query changes, so each result's
  // handler can outlive several renders. Going through a ref means it always calls the latest
  // `onAdd` (and so appends to the sequence as it is now, not as it was when the search ran).
  const onAddRef = useRef(onAdd)
  useLayoutEffect(() => {
    onAddRef.current = onAdd
  })

  const pick = (group: ISoundGroup) => {
    onAddRef.current(group)
    dialogRef.current?.close()
  }

  // Groups previewed from this dialog. Whatever is still playing when it closes gets stopped, so a
  // long or looping preview doesn't carry on after the user has moved on.
  const previewedIDs = useRef(new Set<GroupID>())
  const onPreview = (groupID: GroupID) => {
    previewedIDs.current.add(groupID)
  }
  const stopPreviews = () => {
    const { playingGroups, stopGroup } = useAudioStore.getState()
    previewedIDs.current.forEach((id) => {
      if (playingGroups.includes(id)) {
        stopGroup(id)
      }
    })
    previewedIDs.current.clear()
  }

  const onSearch = (searchText: string) => {
    const sources = groups.filter((g) => g.type === 'source')
    const found =
      searchText.trim().length === 0
        ? [...sources].sort((a, b) => a.name.localeCompare(b.name))
        : new fuse(sources, { keys: ['name', 'tags', 'variant'], threshold: 0.1 })
            .search(searchText)
            .map((r) => r.item)

    return found.map(
      (group) =>
        ({ group, onPick: pick, onPreview }) as AddGroupResultProps & JSX.IntrinsicAttributes
    )
  }

  return (
    <>
      <button
        type="button"
        className="flex flex-col items-center gap-1 rounded-md border-2 border-dashed border-white/40 px-6 py-1 hover:border-secondary hover:text-secondary transition-colors"
        onClick={() => {
          setIsOpen(true)
          dialogRef.current?.showModal()
        }}
      >
        <AddIcon className="w-6 h-6" />
        <span className="text-xs">Add</span>
      </button>
      {/* Portalled out of the sound form so Enter in the search box doesn't submit it. There are
          deliberately no <form>s in here: React bubbles events through portals, so a dialog form's
          submit would still reach the sound form's onSubmit. */}
      {createPortal(
        <dialog
          ref={dialogRef}
          className="modal"
          onClose={() => {
            stopPreviews()
            setIsOpen(false)
          }}
        >
          <div className="modal-box overflow-visible relative">
            <h3 className="font-bold text-lg mb-2">Add a group</h3>
            {isOpen ? (
              <VirtualizedSearch
                className="h-[420px] max-h-[420px]"
                estimateSize={() => 64}
                onSearch={onSearch}
                RenderItem={AddGroupResult}
              />
            ) : (
              // Holds the dialog's size while it animates closed.
              <div className="h-[420px]" />
            )}
            <button
              type="button"
              className="btn btn-error btn-circle absolute -top-3 -right-3"
              title="Close"
              onClick={() => dialogRef.current?.close()}
            >
              <CloseIcon />
            </button>
          </div>
          <div className="modal-backdrop">
            <button type="button" onClick={() => dialogRef.current?.close()}>
              close
            </button>
          </div>
        </dialog>,
        document.body
      )}
    </>
  )
}
