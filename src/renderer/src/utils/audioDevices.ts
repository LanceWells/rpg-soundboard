/**
 * A single audio output device, as surfaced to the Settings UI.
 */
export type AudioOutputDevice = {
  deviceId: string
  label: string
}

/**
 * Lists the system's available audio output devices, with labels. Device labels stay blank until
 * media permission has been granted at least once (standard browser/Chromium behavior), so this
 * briefly requests (and immediately releases) a microphone stream to unlock them before
 * enumerating - the main process is configured to auto-grant `media` permission requests, so this
 * should resolve silently rather than prompting the user.
 */
export async function listAudioOutputDevices(): Promise<AudioOutputDevice[]> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((t) => t.stop())
  } catch (err) {
    console.warn('Could not unlock audio device labels', err)
  }

  const devices = await navigator.mediaDevices.enumerateDevices()

  return devices
    .filter((d): d is MediaDeviceInfo => d.kind === 'audiooutput')
    .map((d) => ({
      deviceId: d.deviceId,
      label: d.label || `Unknown device (${d.deviceId.slice(0, 8)})`
    }))
}
