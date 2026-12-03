import { useEffect } from 'react'
import { useMicStore } from '@renderer/stores/mic/micStore'
import { createTalkDetector } from './talkDetector'

/**
 * Listens to the chosen microphone and decides when the user is talking. Runs in the app's own
 * window (which has the preload bridge) and reports changes to the main process, which passes them
 * on to the OBS overlays.
 */

/**
 * How long the level must stay below the threshold before the mouth closes. Without this the mouth
 * flutters shut between syllables.
 */
const holdMs = 200
const sampleEveryMs = 30

async function openMic(deviceId: string | null): Promise<MediaStream> {
  // The raw signal: browser processing would duck or boost the level and confuse the threshold.
  const processing = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  if (deviceId !== null) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { ...processing, deviceId: { exact: deviceId } }
      })
    } catch (err) {
      // Most likely unplugged. Better to keep the characters moving with the default mic.
      console.warn('Could not open the chosen microphone; using the default instead', err)
    }
  }
  return navigator.mediaDevices.getUserMedia({ audio: processing })
}

/**
 * Listens to the mic while the calling component is mounted, re-opening it if the chosen device
 * changes. Returns nothing: it reports talking to the main process, and the level to
 * {@link useMicStore}.
 */
export function useMicMonitor() {
  const isLoaded = useMicStore((s) => s.isLoaded)
  const deviceId = useMicStore((s) => s.deviceId)

  useEffect(() => {
    useMicStore.getState().load()
  }, [])

  useEffect(() => {
    if (!isLoaded) {
      return
    }
    let cancelled = false
    let cleanup = () => {}

    const start = async () => {
      const stream = await openMic(deviceId)
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      useMicStore.setState({ error: null })

      const ctx = new AudioContext()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      // Not connected to the speakers: it's only measured.
      ctx.createMediaStreamSource(stream).connect(analyser)
      const samples = new Float32Array(analyser.fftSize)

      const detector = createTalkDetector(() => ({
        attackMs: useMicStore.getState().attackMs,
        holdMs
      }))
      let lastSampleAt = performance.now()
      const timer = setInterval(() => {
        analyser.getFloatTimeDomainData(samples)
        let sumOfSquares = 0
        for (const s of samples) {
          sumOfSquares += s * s
        }
        const rms = Math.sqrt(sumOfSquares / samples.length)
        const levelDb = rms > 0 ? Math.max(-100, 20 * Math.log10(rms)) : -100

        // Measured rather than assumed: timers drift, especially under load.
        const now = performance.now()
        const elapsedMs = now - lastSampleAt
        lastSampleAt = now

        const { thresholdDb, isTalking } = useMicStore.getState()
        const nextIsTalking = detector.update(levelDb, thresholdDb, elapsedMs)

        if (nextIsTalking !== isTalking) {
          window.avatars?.SetTalking(nextIsTalking)
        }
        useMicStore.setState({ levelDb, isTalking: nextIsTalking })
      }, sampleEveryMs)

      cleanup = () => {
        clearInterval(timer)
        stream.getTracks().forEach((t) => t.stop())
        ctx.close()
        window.avatars?.SetTalking(false)
        useMicStore.setState({ isTalking: false, levelDb: -100 })
      }
    }

    start().catch((err) => {
      console.error('Could not open the microphone', err)
      useMicStore.setState({ error: err instanceof Error ? err.message : String(err) })
    })

    return () => {
      cancelled = true
      cleanup()
    }
  }, [isLoaded, deviceId])
}
