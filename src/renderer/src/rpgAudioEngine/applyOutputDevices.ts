import { setMainSinkId, setPreviewSinkId } from './ctx'

/**
 * Routes the main and preview `AudioContext`s to the output devices currently saved in settings.
 * Safe to call at any time (e.g. on startup, or right after settings are saved) - falls back to
 * the system default per-context if a configured device is unavailable (see `setSinkId` in
 * `ctx.ts`).
 */
export async function applyOutputDeviceSettings(): Promise<void> {
  const settings = await window.settings.FetchSettings()
  await Promise.all([
    setMainSinkId(settings.outputDeviceId),
    setPreviewSinkId(settings.previewOutputDeviceId)
  ])
}
