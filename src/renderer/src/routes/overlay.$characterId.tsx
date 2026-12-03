import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { CharacterView } from '@renderer/avatar/characterView'
import { AvatarImages, AvatarServerOrigin } from '@renderer/avatar/frames'
import { useAvatarEvents } from '@renderer/avatar/useAvatarEvents'

export const Route = createFileRoute('/overlay/$characterId')({
  component: OverlayRoute
})

type OverlayCharacter = { id: string; name: string; images: AvatarImages }

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; character: OverlayCharacter }

/**
 * The page an OBS Browser Source points at: one character on a transparent background. The root
 * route renders it without the rest of the app, and it uses nothing from the preload bridge, since
 * OBS's browser has none. Everything comes from the avatar server.
 */
function OverlayRoute() {
  const { characterId } = Route.useParams()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${AvatarServerOrigin}/api/characters/${characterId}`)
      if (res.status === 404) {
        setState({ status: 'missing' })
        return
      }
      const character: OverlayCharacter = await res.json()
      const images: AvatarImages = {}
      for (const [slot, path] of Object.entries(character.images)) {
        images[slot] = AvatarServerOrigin + path
      }
      setState({ status: 'ready', character: { ...character, images } })
    } catch {
      // The app isn't running. The event stream keeps retrying and calls `load` once it's back.
    }
  }, [characterId])

  // Reloads whenever the character changes in the app, and once connected.
  const { frame, isConnected } = useAvatarEvents(load)

  useEffect(() => {
    // The app's theme paints the page background; OBS needs it see-through.
    for (const el of [document.documentElement, document.body]) {
      el.style.setProperty('background', 'transparent', 'important')
    }
  }, [])

  return (
    <div className="w-screen h-screen relative">
      {state.status === 'ready' && (
        <CharacterView images={state.character.images} frame={frame} className="w-full h-full" />
      )}
      {/* Only shown when something needs fixing, so normally nothing but the character is on stream. */}
      {!isConnected && <Notice>Not connected to RPG Soundboard</Notice>}
      {isConnected && state.status === 'missing' && (
        <Notice>This character no longer exists in RPG Soundboard</Notice>
      )}
    </div>
  )
}

function Notice(props: { children: string }) {
  return (
    <span className="absolute top-1 left-1 text-xs bg-error text-error-content px-1">
      {props.children}
    </span>
  )
}
