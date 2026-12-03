import { useEffect, useRef, useState } from 'react'
import { AvatarFrame, AvatarServerOrigin, frameFor } from './frames'

const blinkLengthMs = 150

/**
 * Follows the avatar server's events, and returns which frame every character should show. Works
 * anywhere, including inside OBS, since it only needs the server.
 * @param onCharactersChanged Called when a character is renamed, given a new image, or deleted.
 */
export function useAvatarEvents(onCharactersChanged?: () => void): {
  frame: AvatarFrame
  isConnected: boolean
} {
  const [isTalking, setIsTalking] = useState(false)
  const [isBlinking, setIsBlinking] = useState(false)
  const [isConnected, setIsConnected] = useState(false)

  const onChangedRef = useRef(onCharactersChanged)
  useEffect(() => {
    onChangedRef.current = onCharactersChanged
  })

  useEffect(() => {
    // EventSource reconnects by itself, so overlays recover when the app is restarted.
    const events = new EventSource(`${AvatarServerOrigin}/events`)
    let blinkTimer: ReturnType<typeof setTimeout> | undefined

    events.onopen = () => {
      setIsConnected(true)
      // Anything may have changed while disconnected.
      onChangedRef.current?.()
    }
    events.onerror = () => {
      setIsConnected(false)
      setIsTalking(false)
    }
    events.addEventListener('talking', (e) => setIsTalking(JSON.parse(e.data) === true))
    events.addEventListener('characters', () => onChangedRef.current?.())
    events.addEventListener('blink', () => {
      setIsBlinking(true)
      clearTimeout(blinkTimer)
      blinkTimer = setTimeout(() => setIsBlinking(false), blinkLengthMs)
    })

    return () => {
      events.close()
      clearTimeout(blinkTimer)
    }
  }, [])

  return { frame: frameFor(isTalking, isBlinking), isConnected }
}
