import BookImage from '@renderer/assets/images/Buttons/Book.png'
import ScrollImage from '@renderer/assets/images/Buttons/Scroll.png'
import { svgToData } from '@iconify/utils'
import { useRef, useState, useEffect } from 'react'
import { SvgSoundIcon } from 'src/apis/audio/types/items'

/**
 * Props for {@link GroupSvgIcon}.
 */
export type GroupSvgIconProps = {
  icon: SvgSoundIcon
}

/**
 * Renders an SVG icon onto a canvas with pixel-art scaling and foreground color tinting, displayed over a themed background image.
 */
export function GroupSvgIcon(props: GroupSvgIconProps) {
  const { icon } = props

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (canvasRef.current === null) {
      return
    }

    const ctx = canvasRef.current.getContext('2d')
    if (ctx === null) {
      return
    }

    const imagizerCanvas = new OffscreenCanvas(48, 48)
    const iCtx = imagizerCanvas.getContext('2d')
    if (iCtx === null) {
      return
    }

    let cancelled = false

    iCtx.imageSmoothingEnabled = false
    iCtx.imageSmoothingQuality = 'low'
    ctx.imageSmoothingEnabled = false
    ctx.imageSmoothingQuality = 'low'

    ctx.canvas.style.imageRendering = 'pixelated'

    // window.audio crosses IPC, so fetching the icon body is asynchronous - the effect below is
    // guarded with `cancelled` so a stale response can't draw over a newer icon if this effect
    // re-runs (e.g. `icon.name` changes) before the previous fetch resolves.
    window.audio.Icons.GetIcon({ iconName: icon.name ?? 'moon' }).then(({ icon: iconResp }) => {
      if (cancelled) {
        return
      }

      if (iconResp === undefined) {
        // No matching icon - leave the skeleton showing rather than drawing a broken canvas.
        console.warn(`Could not find an icon named "${icon.name}".`)
        return
      }

      const dataurl = svgToData(iconResp.body)

      const svgImg = new Image()

      svgImg.height = 48
      svgImg.width = 48
      svgImg.style.imageRendering = 'pixelated'

      const onload = () => {
        if (cancelled) {
          return
        }

        iCtx.reset()
        iCtx.clearRect(0, 0, iCtx.canvas.width, iCtx.canvas.height)
        iCtx.imageSmoothingEnabled = false

        ctx.reset()
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
        ctx.imageSmoothingEnabled = false

        iCtx.drawImage(svgImg, 0, 0, 24, 24)
        const imgBitmap = iCtx.canvas.transferToImageBitmap()

        ctx.transform(9, 0, 0, 9, 0, 0)
        ctx.drawImage(imgBitmap, 2, 2, 24, 24)
        imgBitmap.close()

        ctx.globalCompositeOperation = 'source-in'
        ctx.fillStyle = icon.foregroundColor
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)

        setIsLoading(false)
        svgImg.removeEventListener('load', onload)
      }

      svgImg.addEventListener('load', onload)

      svgImg.src = dataurl
    })

    return () => {
      cancelled = true
    }
  }, [icon.foregroundColor, icon.name, canvasRef.current, canvasRef.current?.getContext('2d')])

  const [r, g, b] = [
    icon.foregroundColor.substring(1, 3),
    icon.foregroundColor.substring(3, 5),
    icon.foregroundColor.substring(5, 7)
  ]

  const brightness = (Number.parseInt(r, 16) + Number.parseInt(g, 16) + Number.parseInt(b, 16)) / 3
  const bgImg = brightness > 100 ? BookImage : ScrollImage

  return (
    <div
      className={`
      w-[100px]
      h-[100px]
      relative
    `}
    >
      <div
        className={`
          w-[100px]
          h-[100px]
          transition-opacity
          skeleton
          ${isLoading ? 'opacity-100' : 'opacity-0'}
      `}
      />
      <div
        className={`
          transition-opacity
          w-full
          h-full
          absolute
          top-0
          ${isLoading ? 'opacity-0' : 'opacity-100'}
        `}
      >
        <img
          className={`
          absolute
          top-0
          left-0
          z-40
        `}
          src={bgImg}
          width={144}
          height={144}
        />
        <canvas
          className={`
          absolute
          z-50
          w-full
          h-full
          top-0
          left-0
        `}
          width={144}
          height={144}
          ref={canvasRef}
        />
      </div>
    </div>
  )
}
