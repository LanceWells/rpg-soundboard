import { useEffect, useRef } from 'react'
import { twMerge } from 'tailwind-merge'
import { AvatarFrame, AvatarImages, isTalkingFrame, slotForFrame } from './frames'

/**
 * How high the character hops when it starts talking, as a share of its box's height. The art sits
 * this far below the top of the box, so the hop never goes past the edge (in OBS, it would be cut
 * off).
 */
const hopHeight = '3cqh'
/**
 * The whole hop, up and back down.
 */
const hopMs = 200
/**
 * How the character looks while it isn't talking: dimmed, so talking stands out.
 */
const quietFilter = 'brightness(0.6)'
const dimFadeMs = 150

/**
 * Draws a character in the given frame, scaled to fit. Every image is kept loaded and only the
 * current one is visible, so switching frames is instant: no flicker while an image loads.
 *
 * The character is dimmed while it isn't talking, and hops once each time it starts.
 */
export function CharacterView(props: {
  images: AvatarImages
  frame: AvatarFrame
  className?: string
}) {
  const { images, frame, className } = props
  const visible = slotForFrame(images, frame)
  const isTalking = isTalkingFrame(frame)
  const hopperRef = useRef<HTMLDivElement | null>(null)

  // Only when talking starts: blinks change the frame, but not whether it's talking.
  useEffect(() => {
    if (isTalking) {
      hopperRef.current?.animate(
        [
          { transform: 'translateY(0)' },
          { transform: `translateY(-${hopHeight})` },
          { transform: 'translateY(0)' }
        ],
        { duration: hopMs, easing: 'linear' }
      )
    }
  }, [isTalking])

  return (
    // A size container, so `cqh` (the hop height) is a share of this box's height.
    <div className={twMerge('relative', className)} style={{ containerType: 'size' }}>
      <div
        ref={hopperRef}
        className="absolute inset-x-0 bottom-0"
        style={{
          top: hopHeight,
          filter: isTalking ? 'none' : quietFilter,
          transition: `filter ${dimFadeMs}ms linear`
        }}
      >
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
    </div>
  )
}
