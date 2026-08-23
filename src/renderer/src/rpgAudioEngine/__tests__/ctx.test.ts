import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// happy-dom implements no Web Audio API at all - `AudioContext`, `setSinkId`, etc. don't exist -
// so `ctx.ts` (which constructs `new AudioContext()` at module-eval time) needs a fake global
// stubbed in before it's (dynamically) imported, per test.

function makeAudioParam() {
  return { setValueAtTime: vi.fn() }
}

function makeNode(): { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> } {
  return { connect: vi.fn(), disconnect: vi.fn() }
}

class FakeAudioContext {
  public currentTime = 0
  public destination = makeNode()
  public setSinkId = vi.fn().mockResolvedValue(undefined)

  createDynamicsCompressor() {
    return {
      threshold: makeAudioParam(),
      knee: makeAudioParam(),
      ratio: makeAudioParam(),
      attack: makeAudioParam(),
      release: makeAudioParam(),
      ...makeNode()
    }
  }
}

// `ctx.ts` builds its reverb graph out of real impulse-response files fetched over the network -
// mock the convolver node so that never happens, and so `RandomReverbNode` (used unmocked) has
// something connectable to hold.
vi.mock('../node/convolver', () => ({
  RpgAudioConvolverNode: vi.fn().mockImplementation(function (this: any) {
    this.getNode = () => ({ connect: vi.fn(), disconnect: vi.fn() })
    this.connect = vi.fn()
    this.disconnect = vi.fn()
  })
}))

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('AudioContext', FakeAudioContext)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resolveCtx', () => {
  it('resolves Effectless, Soundtrack, and Environmental to the same main AudioContext', async () => {
    const { resolveCtx, AudioCtx } = await import('../ctx')
    const { Ctx } = await import('../types')

    expect(resolveCtx(Ctx.Effectless).ctx).toBe(AudioCtx)
    expect(resolveCtx(Ctx.Soundtrack).ctx).toBe(AudioCtx)
    expect(resolveCtx(Ctx.Environmental).ctx).toBe(AudioCtx)
  })

  it('resolves Preview to a distinct AudioContext from the main one', async () => {
    const { resolveCtx, AudioCtx } = await import('../ctx')
    const { Ctx } = await import('../types')

    const preview = resolveCtx(Ctx.Preview)

    expect(preview.ctx).not.toBe(AudioCtx)
    expect(preview.destination).toBe(preview.ctx.destination)
  })
})

describe('setMainSinkId / setPreviewSinkId', () => {
  it('routes the main context to the requested device', async () => {
    const { setMainSinkId, AudioCtx } = await import('../ctx')

    await setMainSinkId('device-a')

    expect(AudioCtx.setSinkId).toHaveBeenCalledWith('device-a')
  })

  it('routes the preview context independently of the main one', async () => {
    const { setMainSinkId, setPreviewSinkId, AudioCtx, resolveCtx } = await import('../ctx')
    const { Ctx } = await import('../types')
    const previewCtx = resolveCtx(Ctx.Preview).ctx

    await setMainSinkId('device-a')
    await setPreviewSinkId('device-b')

    expect(AudioCtx.setSinkId).toHaveBeenCalledWith('device-a')
    expect(previewCtx.setSinkId).toHaveBeenCalledWith('device-b')
  })

  it("routes to 'default' when given null", async () => {
    const { setMainSinkId, AudioCtx } = await import('../ctx')

    await setMainSinkId(null)

    expect(AudioCtx.setSinkId).toHaveBeenCalledWith('default')
  })

  it('falls back to the default device when the requested device rejects', async () => {
    const { setMainSinkId, AudioCtx } = await import('../ctx')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    ;(AudioCtx.setSinkId as ReturnType<typeof vi.fn>)
      .mockRejectedValueOnce(new Error('device unavailable'))
      .mockResolvedValueOnce(undefined)

    await setMainSinkId('unplugged-device')

    expect(AudioCtx.setSinkId).toHaveBeenNthCalledWith(1, 'unplugged-device')
    expect(AudioCtx.setSinkId).toHaveBeenNthCalledWith(2, 'default')
    errorSpy.mockRestore()
  })

  it('swallows the error if even the fallback to default fails', async () => {
    const { setMainSinkId, AudioCtx } = await import('../ctx')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    ;(AudioCtx.setSinkId as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('no devices'))

    await expect(setMainSinkId('unplugged-device')).resolves.toBeUndefined()

    errorSpy.mockRestore()
  })
})
