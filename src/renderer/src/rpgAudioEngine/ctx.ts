import { RpgAudioConvolverNode } from './node/convolver'
import caveImpulse from '../assets/impulseResponses/echothief_moonsmugglers.wav'
import punchbowlImpulse from '../assets/impulseResponses/echothief_devilpunchbowl.wav'
import casaImpulse from '../assets/impulseResponses/echothief_casagrande.wav'
import greekImpulse from '../assets/impulseResponses/echothief_greektheater.wav'
import patio from '../assets/impulseResponses/echothief_supercomppatio.wav'
import batcave from '../assets/impulseResponses/echothief_batcave.wav'
import { RandomReverbNode } from './node/randomReverb'
import { Ctx } from './types'

/**
 * Holds the shared audio processing graph nodes (convolver, compressor, random reverb) for the engine.
 */
class AudioProcessingNodes {
  public readonly cave: RpgAudioConvolverNode
  public readonly caveRandom: RandomReverbNode

  private readonly compressorNode: DynamicsCompressorNode

  constructor(ctx: AudioContext) {
    this.compressorNode = ctx.createDynamicsCompressor()
    this.compressorNode.threshold.setValueAtTime(-50, ctx.currentTime)
    this.compressorNode.knee.setValueAtTime(40, ctx.currentTime)
    this.compressorNode.ratio.setValueAtTime(12, ctx.currentTime)
    this.compressorNode.attack.setValueAtTime(0, ctx.currentTime)
    this.compressorNode.release.setValueAtTime(0.25, ctx.currentTime)

    this.cave = new RpgAudioConvolverNode(ctx, casaImpulse)
    this.cave.getNode().connect(ctx.destination)

    this.caveRandom = new RandomReverbNode({
      nodes: [
        new RpgAudioConvolverNode(ctx, caveImpulse),
        new RpgAudioConvolverNode(ctx, punchbowlImpulse),
        new RpgAudioConvolverNode(ctx, greekImpulse),
        new RpgAudioConvolverNode(ctx, patio),
        new RpgAudioConvolverNode(ctx, batcave)
      ]
    })

    this.caveRandom.connect(this.compressorNode)
    this.compressorNode.connect(ctx.destination)
  }
}

/**
 * The singleton Web Audio API context used for regular (non-preview) playback.
 */
export const AudioCtx = new AudioContext()

/**
 * The singleton audio processing node graph (reverb, compressor) wired to the main context.
 */
export const AudioProcessing = new AudioProcessingNodes(AudioCtx)

/**
 * A second context dedicated to the `Ctx.Preview` context. Deliberately has no reverb/compressor
 * graph of its own, so previewing a sound always plays it dry, regardless of the sound's own
 * (overridden) `Ctx` - this is what lets it be routed to a separate output device from regular
 * playback (`AudioContext.setSinkId` routes a whole context's output, so genuinely independent
 * devices require two separate contexts).
 */
const PreviewAudioCtx = new AudioContext()

/**
 * What a given {@link Ctx} resolves to: which underlying `AudioContext` a sound's node graph
 * should be built against, and which node within that context's graph it should terminate at.
 */
export type CtxResolution = {
  ctx: AudioContext
  destination: AudioNode
}

/**
 * Resolves a {@link Ctx} value to the audio context and destination node a sound built with that
 * context should use. `Ctx.Preview` is the only value routed to a different underlying
 * `AudioContext` - every other value shares the main context, differing only in which node within
 * it they connect to (e.g. `Ctx.Environmental`'s reverb chain).
 */
export function resolveCtx(ctx: Ctx): CtxResolution {
  switch (ctx) {
    case Ctx.Environmental:
      return { ctx: AudioCtx, destination: AudioProcessing.caveRandom.getRandomNode() }
    case Ctx.Preview:
      return { ctx: PreviewAudioCtx, destination: PreviewAudioCtx.destination }
    default:
      return { ctx: AudioCtx, destination: AudioCtx.destination }
  }
}

/**
 * Routes an `AudioContext`'s entire output to the given device, falling back to the system default
 * if the device is unavailable (e.g. unplugged) rather than leaving the context silently unrouted.
 */
async function setSinkId(ctx: AudioContext, deviceId: string | null): Promise<void> {
  try {
    await ctx.setSinkId(deviceId ?? 'default')
  } catch (err) {
    console.error('Failed to set audio sink; falling back to default device', err)
    try {
      await ctx.setSinkId('default')
    } catch {
      // Nothing more we can do - leave the context on whatever sink it already has.
    }
  }
}

/**
 * Sets the output device used for regular (non-preview) playback.
 * @param deviceId The device to route to, or `null` for the system default.
 */
export const setMainSinkId = (deviceId: string | null): Promise<void> =>
  setSinkId(AudioCtx, deviceId)

/**
 * Sets the output device used for `Ctx.Preview` playback.
 * @param deviceId The device to route to, or `null` for the system default.
 */
export const setPreviewSinkId = (deviceId: string | null): Promise<void> =>
  setSinkId(PreviewAudioCtx, deviceId)
