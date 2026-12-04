import type { AvatarSlot, Character } from 'src/apis/avatars/types'

/**
 * Where the main process's avatar server listens. The app window asks the main process; an overlay
 * in OBS was loaded from the server itself, so it's the page's own address.
 */
export const AvatarServerOrigin = window.avatars?.ServerOrigin ?? window.location.origin

/**
 * The URL to give an OBS Browser Source for a character.
 */
export const overlayUrl = (id: string) => `${AvatarServerOrigin}/overlay/${id}`

/**
 * Which image a character should show right now. The same names as the image slots: mouth closed
 * or open, with or without a blink.
 */
export type AvatarFrame = AvatarSlot

/**
 * A character's images as URLs, by slot.
 */
export type AvatarImages = Partial<Record<AvatarSlot, string>>

export function frameFor(isTalking: boolean, isBlinking: boolean): AvatarFrame {
  if (isTalking) {
    return isBlinking ? 'openBlink' : 'open'
  }
  return isBlinking ? 'closedBlink' : 'closed'
}

/**
 * Whether a frame is one where the character is talking (mouth open), blinking or not.
 */
export function isTalkingFrame(frame: AvatarFrame): boolean {
  return frame === 'open' || frame === 'openBlink'
}

/**
 * What to show when a character is missing the image for a frame, best first. A missing blink falls
 * back to the same mouth without one, so a character only needs its "mouth closed" image. Every
 * list ends with every slot, so a character with any image at all always shows something.
 */
const fallbacks: Record<AvatarFrame, AvatarSlot[]> = {
  closed: ['closed', 'open', 'closedBlink', 'openBlink'],
  open: ['open', 'closed', 'openBlink', 'closedBlink'],
  closedBlink: ['closedBlink', 'closed', 'open', 'openBlink'],
  openBlink: ['openBlink', 'open', 'closedBlink', 'closed']
}

/**
 * Picks which of a character's images to show for a frame, or `undefined` if it has none at all.
 */
export function slotForFrame(images: AvatarImages, frame: AvatarFrame): AvatarSlot | undefined {
  return fallbacks[frame].find((slot) => images[slot] !== undefined)
}

/**
 * A character's images as URLs on the avatar server.
 */
export function characterImageUrls(character: Character): AvatarImages {
  const urls: AvatarImages = {}
  for (const [slot, file] of Object.entries(character.images)) {
    urls[slot as AvatarSlot] = `${AvatarServerOrigin}/avatar-images/${character.id}/${file}`
  }
  return urls
}
