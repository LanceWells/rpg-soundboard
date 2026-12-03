import { CSSProperties } from 'react'
import { useShallow } from 'zustand/shallow'
import { GroupID } from 'src/apis/audio/types/groups'
import { ISoundGroup } from 'src/apis/audio/types/items'
import { HeadphonesIcon, StopIcon } from '@renderer/assets/icons'
import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { SmallGroupIcon } from './smallGroupIcon'

/**
 * Props for {@link AddGroupResult}.
 */
export type AddGroupResultProps = {
  group: ISoundGroup
  /**
   * Positioning from the virtualized list.
   */
  style: CSSProperties
  onPick: (group: ISoundGroup) => void
  /**
   * Called when the user starts a preview of this group, so the dialog can stop it on close.
   */
  onPreview: (groupID: GroupID) => void
}

/**
 * One search result in the "Add a group" dialog: a preview toggle, and the group itself, which adds
 * it to the sequence when clicked.
 */
export function AddGroupResult(props: AddGroupResultProps) {
  const { group, style, onPick, onPreview } = props

  return (
    <div style={style} className="flex w-full items-center gap-1">
      <PreviewToggle group={group} onPreview={onPreview} />
      <button
        type="button"
        className="flex flex-1 min-w-0 h-full items-center gap-3 rounded-md px-2 text-left hover:bg-base-100"
        onClick={() => onPick(group)}
        title={`Add ${group.name}`}
      >
        <SmallGroupIcon group={group} />
        <span className="flex-1 truncate">{group.name}</span>
        <span className="text-xs opacity-60">{group.variant}</span>
      </button>
    </div>
  )
}

type PreviewToggleProps = {
  group: ISoundGroup
  onPreview: (groupID: GroupID) => void
}

/**
 * Plays a group on the preview output, or stops it if it's already playing - the same behaviour as
 * the board's preview button (Rapid groups always play again rather than stopping).
 */
function PreviewToggle(props: PreviewToggleProps) {
  const { group, onPreview } = props
  const { previewGroup, stopGroup, isPlaying } = useAudioStore(
    useShallow((state) => ({
      previewGroup: state.previewGroup,
      stopGroup: state.stopGroup,
      isPlaying: state.playingGroups.includes(group.id)
    }))
  )
  const showStop = isPlaying && group.variant !== 'Rapid'

  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm btn-square shrink-0"
      title={showStop ? `Stop ${group.name}` : `Preview ${group.name}`}
      onClick={() => {
        if (showStop) {
          stopGroup(group.id)
        } else {
          previewGroup(group.id)
          onPreview(group.id)
        }
      }}
    >
      {showStop ? (
        <StopIcon className="w-4 h-4" />
      ) : (
        <HeadphonesIcon className="w-4 h-4 stroke-white fill-white" />
      )}
    </button>
  )
}
