// `AudioContext.prototype.setSinkId` (routes a whole context's output to a chosen device) isn't
// part of TypeScript's bundled DOM lib yet - it's shipped in Chromium since v110 (well within this
// app's Electron/Chromium baseline) but isn't Baseline-standard across browsers, so lib.dom.d.ts
// only declares the older, per-element `HTMLMediaElement.setSinkId`.
// https://developer.mozilla.org/docs/Web/API/AudioContext/setSinkId
export {}

declare global {
  interface AudioContext {
    setSinkId(sinkId: string | { type: 'none' }): Promise<void>
  }
}
