import { twMerge } from 'tailwind-merge'
import { AvatarFrame, AvatarImages, slotForFrame } from './frames'

/**
 * Draws a character in the given frame, scaled to fit. Every image is kept loaded and only the
 * current one is visible, so switching frames is instant: no flicker while an image loads.
 */
export function CharacterView(props: {
  images: AvatarImages
  frame: AvatarFrame
  className?: string
}) {
  const { images, frame, className } = props
  const visible = slotForFrame(images, frame)

  return (
    <div className={twMerge('relative', className)}>
      {Object.entries(images).map(([slot, url]) => (
        <img
          key={slot}
          src={url}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-contain"
          style={{ visibility: slot === visible ? 'visible' : 'hidden' }}
        />
      ))}
    </div>
  )
}
