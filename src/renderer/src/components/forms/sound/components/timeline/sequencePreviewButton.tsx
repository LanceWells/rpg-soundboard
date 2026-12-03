import { useEffect, useRef, useState } from 'react'
import { GroupID } from 'src/apis/audio/types/groups'
import {
  ISoundGroup,
  SequenceElementID,
  SoundGroupSequenceElement
} from 'src/apis/audio/types/items'
import { SoundIcon, StopIcon } from '@renderer/assets/icons'
import { SequenceSoundContainer } from '@renderer/utils/soundContainer/variants/sequence'
import { Ctx } from '@renderer/rpgAudioEngine'

/**
 * Props for {@link SequencePreviewButton}.
 */
export type SequencePreviewButtonProps = {
  sequence: SoundGroupSequenceElement[]
  groups: ISoundGroup[]
  setIsElementPlaying: (id: SequenceElementID, isPlaying: boolean) => void
}

/**
 * Plays the sequence as it currently stands in the form, reporting each clip as it starts and
 * stops so the timeline can highlight it.
 */
export function SequencePreviewButton(props: SequencePreviewButtonProps) {
  const { sequence, groups, setIsElementPlaying } = props
  const [isPlaying, setIsPlaying] = useState(false)
  const containerRef = useRef<SequenceSoundContainer | null>(null)

  // Stop the preview if the editor goes away mid-playback.
  useEffect(() => () => containerRef.current?.Stop(), [])

  const play = async () => {
    // A group that has since been deleted can't be played; leave it out rather than failing.
    const playable = sequence.filter(
      (e) => e.type === 'delay' || groups.some((g) => g.id === e.groupID)
    )
    const effectGroups = await Promise.all(SequenceSoundContainer.ApiToSetupElements(playable))

    const container = new SequenceSoundContainer(
      {
        effectGroups,
        elementPlayingHandler: (id) => setIsElementPlaying(id, true),
        elementStoppedHandler: (id) => setIsElementPlaying(id, false),
        stoppedHandler: {
          id: '' as GroupID,
          handler: () => setIsPlaying(false)
        }
      },
      Ctx.Effectless
    )

    await container.Init()
    containerRef.current = container
    container.Play()
    setIsPlaying(true)
  }

  return isPlaying ? (
    <button
      type="button"
      className="btn btn-sm btn-secondary gap-1"
      onClick={() => containerRef.current?.Stop()}
    >
      <StopIcon className="w-4 h-4" />
      Stop
    </button>
  ) : (
    <button
      type="button"
      className="btn btn-sm btn-secondary gap-1"
      onClick={play}
      disabled={!sequence.some((e) => e.type === 'group')}
    >
      <SoundIcon className="w-4 h-4" />
      Preview
    </button>
  )
}
