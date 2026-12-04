import WoodenShelf from '@renderer/assets/images/Layout/WoodShelf.png'
import { GroupID } from 'src/apis/audio/types/groups'
import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { useShallow } from 'zustand/shallow'
import { useCallback, useRef } from 'react'
import { MemoizedGroupIcon } from '../icon/base'
import { VariantTag } from './variantTag'
import { useNavigate } from '@tanstack/react-router'
import { DeleteGroupConfirmationDialogId } from '@renderer/components/dialogs/deleteGroupConfirmationDialog'
import { PencilIcon, DeleteIcon, HeadphonesIcon } from '@renderer/assets/icons'

/**
 * Props for {@link Group}.
 */
export type GroupBaseProps = {
  id: GroupID
}

/**
 * Renders a sound group button with its icon, name, variant tag, and a context-menu dropdown for
 * edit and delete actions.
 */
export function Group(props: GroupBaseProps) {
  const { id } = props

  const getGroup = useAudioStore((store) => store.getGroup)
  const setGroupToDelete = useAudioStore((store) => store.setGroupBeingDeletedID)

  const group = getGroup(id)
  const name = useAudioStore((store) => store.getDisplayName(group))
  const nav = useNavigate()

  const { playGroup, previewGroup, stopGroup, isPlaying } = useAudioStore(
    useShallow((state) => ({
      playGroup: state.playGroup,
      previewGroup: state.previewGroup,
      stopGroup: state.stopGroup,
      isPlaying: state.playingGroups.some((g) => g === group.id)
    }))
  )

  const onClickPlay = useCallback(() => {
    if (group.variant !== 'Rapid' && isPlaying) {
      stopGroup(group.id)
    } else {
      playGroup(group.id)
    }
  }, [group, isPlaying])

  const onClickPreview = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (group.variant !== 'Rapid' && isPlaying) {
        stopGroup(group.id)
      } else {
        previewGroup(group.id)
      }
      // The dropdown is a CSS-only `:focus-within` affair - closing it means removing focus from
      // whatever's currently focused *inside* it, which is this button (not the anchor div the
      // dropdown opens from), now that it's just been clicked.
      e.currentTarget.blur()
    },
    [group, isPlaying]
  )

  const popoverRef = useRef<HTMLDivElement | null>(null)
  const anchorId = `--anchor-${id.replaceAll('-', '')}`

  return (
    <div
      style={{
        anchorName: anchorId
      }}
    >
      <button
        style={
          {
            '--hover-label': `"${name}"`
          } as React.CSSProperties
        }
        onContextMenu={() => {
          if (popoverRef?.current) {
            popoverRef.current.focus()
            // popoverRef.current.showPopover()
          }
        }}
        data-groupid={group.id}
        className={`
        cursor-pointer
        justify-items-center
        overflow-ellipsis
        overflow-clip
        w-[150px]
        w-max-[150px]
        h-[168px]
        h-max-[168px]
        relative
        before:absolute
        before:w-full
        before:h-full
        before:opacity-0
        before:left-0
        before:top-0
        before:z-50
        before:text-white
        before:bg-black
        active:before:bg-blue-500
        before:content-[var(--hover-label)]
        before:flex
        before:items-center
        before:justify-center
        before:transition-opacity
        before:p-2
        hover:before:opacity-90
        rounded-md
      `}
        onClick={onClickPlay}
      >
        <div
          className={`
            absolute
            left-1/2
            -top-2
            transform-[translate(-50%,_0%)]
          `}
        >
          <MemoizedGroupIcon icon={group.icon} />
        </div>
        <img
          className={`
          absolute
          top-0
          left-1/2
          transform-[translate(-50%,_0)]
        `}
          src={WoodenShelf}
        />
        <div
          className={`
          max-w-3/4
          overflow-hidden
          overflow-ellipsis
          absolute
          top-28
          w-[140px]
          z-30
          left-3
          p-1
          pointer-events-none
          h-14
          flex
          items-center
          justify-center
          ${
            isPlaying
              ? 'background-animate bg-gradient-to-r from-indigo-500 via-green-500 to-pink-500 bg-clip-text text-transparent select-none'
              : 'text-white'
          }
        `}
        >
          <span
            className={`
            text-md
            line-clamp-2
          `}
          >
            {name}
          </span>
        </div>
        <VariantTag
          variant={group.variant}
          className={`
          absolute
          bottom-0
          right-0
          z-20
        `}
        />
      </button>
      <div className="dropdown absolute bottom-0 left-0">
        <div tabIndex={0} role="button" ref={popoverRef}></div>
        <ul
          tabIndex={-1}
          className="menu dropdown-content relative bg-base-100 z-50 shadow-pixel-md"
        >
          <li>
            <button
              onClick={() =>
                nav({
                  to: '/sound/$groupId/edit',
                  params: {
                    groupId: id
                  }
                })
              }
              className="btn flex flex-row items-center"
            >
              <PencilIcon className="w-4 h-4" />
              Edit
            </button>
          </li>
          {group.variant !== 'Soundtrack' && (
            <li>
              <button onClick={onClickPreview} className="btn flex flex-row items-center">
                <HeadphonesIcon className="w-4 h-4 stroke-white fill-white" />
                Preview
              </button>
            </li>
          )}
          <li>
            <button
              onClick={() => {
                setGroupToDelete(id)
                ;(
                  document.getElementById(DeleteGroupConfirmationDialogId) as HTMLDialogElement
                ).showModal()
              }}
              className="btn btn-error flex flex-row items-center"
            >
              <DeleteIcon className="w-4 h-4" />
              Delete
            </button>
          </li>
        </ul>
      </div>
    </div>
  )
}
