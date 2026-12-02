import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { GroupIcon } from '../icon/base'
import { MoveIcon, StopIcon } from '@renderer/assets/icons'
import { useEffect, useState } from 'react'
import { SoundIcon } from 'src/apis/audio/types/items'

/**
 * Renders the currently-active soundtrack controls: title, group icon, stop, skip-next, and volume slider. Returns null when no soundtrack is active.
 */
export function Playback() {
  const soundtrack = useAudioStore((state) => state.activeSoundtrack)
  const playNextSong = useAudioStore((state) => state.playNextSong)
  const stopGroup = useAudioStore((state) => state.stopGroup)
  const setMusicVolume = useAudioStore((state) => state.setMusicVolume)

  if (soundtrack === null) {
    return null
  }

  return (
    <div
      className={`
      bg-shop-300
      shadow-pixel-md
      my-4
      p-2
      grid
      gap-x-4
      [grid-template-areas:"title_title"_"album_controls"]
    `}
    >
      <span className="[grid-area:title]">
        {soundtrack.groupName} - {soundtrack.effectName}
      </span>
      <div className={`[grid-area:album] overflow-clip`}>
        <AlbumArt icon={soundtrack.icon} songPath={soundtrack.effectPath} />
      </div>
      <div
        className={`
          grid
          gap-1
          content-center
          [grid-area:controls]
          [grid-template-areas:"stop_next"_"volume_volume"]
      `}
      >
        <button onClick={() => stopGroup(soundtrack.groupID)} className="btn [grid-area:stop]">
          <StopIcon />
        </button>
        <button onClick={() => playNextSong()} className="btn [grid-area:next">
          <MoveIcon />
        </button>
        <input
          type="range"
          className="range [grid-area:volume]"
          min={0}
          max={200}
          step={10}
          value={soundtrack.volume ?? 100}
          onChange={(e) => {
            const newVolume = Number.parseInt(e.currentTarget.value)
            setMusicVolume(newVolume)
            console.log(newVolume)
          }}
        />
      </div>
    </div>
  )
}

type AlbumArtProps = {
  icon: SoundIcon
  songPath: string | undefined
}

/**
 * Shows the cover art embedded in the playing song, falling back to the group's icon when the song
 * has none (or while it's still being looked up).
 */
function AlbumArt(props: AlbumArtProps) {
  const { icon, songPath } = props
  const [art, setArt] = useState<{ path: string; coverArt: string | null } | null>(null)

  useEffect(() => {
    if (songPath === undefined) {
      return
    }

    let cancelled = false
    window.audio.Sounds.GetCoverArt({ path: songPath })
      .then(({ coverArt }) => {
        if (!cancelled) {
          setArt({ path: songPath, coverArt })
        }
      })
      .catch((err) => console.error('Could not load cover art', err))

    return () => {
      cancelled = true
    }
  }, [songPath])

  // Ignore art left over from the previous song until this one's lookup finishes.
  const coverArt = art !== null && art.path === songPath ? art.coverArt : null
  if (coverArt === null) {
    return <GroupIcon icon={icon} />
  }

  return (
    <img
      src={coverArt}
      alt="Album cover"
      className={`
        w-[100px]
        h-[100px]
        min-w-[100px]
        min-h-[100px]
        object-contain
        rounded-md
        border-white
        bg-gray-900
        border-2
    `}
    />
  )
}
