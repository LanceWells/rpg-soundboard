import { SoundVariants } from 'src/apis/audio/types/soundVariants'
import { GroupID, SoundEffectWithPlayerDetails } from 'src/apis/audio/types/groups'
import { Handler, ISoundContainer } from '../interface'
import { NewSoundContainer } from '../util'
import { SequenceElementID, SoundGroupSequenceElement } from 'src/apis/audio/types/items'
import { Ctx } from '@renderer/rpgAudioEngine'

/**
 * A timed pause element within a sequence.
 */
export type Delay = {
  type: 'delay'
  id: SequenceElementID
  delayInMs: number
}

/**
 * A sound group element within a sequence, carrying its resolved effects and variant.
 */
export type Group = {
  type: 'group'
  groupID: GroupID
  id: SequenceElementID
  effects: SoundEffectWithPlayerDetails[]
  variant: SoundVariants
}

/**
 * Union of the two element types that can appear in a sequence.
 */
export type EffectGroup = Delay | Group

/**
 * Setup parameters specific to a SequenceSoundContainer.
 */
export type SequenceSpecificSetup = {
  effectGroups: EffectGroup[]
  elementPlayingHandler?: (sequence: SequenceElementID, container: ISoundContainer) => void
  elementStoppedHandler?: (sequence: SequenceElementID, container: ISoundContainer) => void
  stoppedHandler?: Handler<GroupID>
}

type EffectTiming = {
  effect: SequenceElementID
  delay: number
}

type ContainerWithSequenceID = {
  container: ISoundContainer
  id: SequenceElementID
}

/**
 * Sound container for the Sequence variant: plays a series of groups and delays in order, with optional looping.
 */
export class SequenceSoundContainer implements ISoundContainer {
  Variant: SoundVariants = 'Sequence'
  LoadedEffectID: `eff-${string}-${string}-${string}-${string}-${string}` | undefined = undefined

  private containers: Map<SequenceElementID, ISoundContainer>
  private setup: SequenceSpecificSetup
  private effectTiming: EffectTiming[] = []
  private totalRuntime: number = 0
  private activeTimeouts: NodeJS.Timeout[] = []
  private activeLoopInterval: NodeJS.Timeout | undefined
  private ctx: Ctx

  private elementPlayingHandler:
    | ((sequence: SequenceElementID, container: ISoundContainer) => void)
    | undefined

  private elementStoppedHandler:
    | ((sequence: SequenceElementID, container: ISoundContainer) => void)
    | undefined

  private stoppedHandler: Handler<GroupID> | undefined

  durationMap: Map<string, number> = new Map()

  constructor(setup: SequenceSpecificSetup, ctx: Ctx) {
    this.ctx = ctx
    this.setup = setup
    this.containers = new Map()
    this.elementPlayingHandler = setup.elementPlayingHandler
    this.elementStoppedHandler = setup.elementStoppedHandler
    this.stoppedHandler = setup.stoppedHandler
  }

  get Volume() {
    return 1
  }

  async GetDuration(): Promise<number> {
    return [...this.durationMap.values()].reduce((acc, curr) => curr + acc, 0)
  }

  async Init() {
    const containerPromises = this.setup.effectGroups
      .filter((g) => g.type === 'group')
      .map((e) =>
        Promise.race([
          new Promise<ContainerWithSequenceID>(async (res) => {
            const isStopped = (gid: string, container: ISoundContainer) => {
              if (this.elementStoppedHandler) {
                this.elementStoppedHandler(gid as SequenceElementID, container)
              }
            }

            const container = NewSoundContainer(
              e.variant,
              undefined,
              {
                effects: e.effects,
                stopHandler: {
                  id: e.id,
                  handler: isStopped
                }
              },
              false,
              this.ctx
            )

            const duration = await container.GetDuration()
            this.durationMap.set(e.id, duration)
            res({ container, id: e.id as SequenceElementID })
          }),
          new Promise<ContainerWithSequenceID>((_res, rej) =>
            setTimeout(() => rej(`Could not load ${e.groupID} in time`), 1500000)
          )
        ])
      )

    const containers = await Promise.all(containerPromises)
    this.containers = new Map(containers.map((c) => [c.id, c.container]))

    const timing = this.setup.effectGroups.reduce(
      (acc, curr) => {
        if (curr.type === 'delay') {
          acc.runningTimer += curr.delayInMs
          return acc
        }

        // A duration of 0 means it couldn't be determined - still play the element (it just won't
        // push back the elements after it) rather than silently dropping it from the sequence.
        const thisContainerDuration = this.durationMap.get(curr.id)
        if (thisContainerDuration !== undefined) {
          acc.effects.push({
            delay: acc.runningTimer,
            effect: curr.id
          })
          acc.runningTimer += thisContainerDuration
        }

        return acc
      },
      {
        runningTimer: 0,
        effects: []
      } as {
        runningTimer: number
        effects: EffectTiming[]
      }
    )

    this.totalRuntime = timing.runningTimer
    this.effectTiming = timing.effects

    return this
  }

  Duration: number | undefined

  Play(): void {
    const getEffectPromises = (() => {
      const effectPromises = this.effectTiming.map(async (e) => {
        const effect = this.containers.get(e.effect)

        if (effect === undefined) {
          console.error(`Could not get sequence effect with id ${e.effect}`)
          return
        }

        await new Promise((res) => {
          const t = setTimeout(res, e.delay)
          this.activeTimeouts.push(t)
        })

        if (this.elementPlayingHandler) {
          this.elementPlayingHandler(e.effect, effect)
        }

        effect.Play()
        return
      })

      const runtimeElapsedPromise = new Promise<void>((res) => setTimeout(res, this.totalRuntime))
      return [...effectPromises, runtimeElapsedPromise]
    }).bind(this)

    const playSequenceSounds = async () => {
      await Promise.all(getEffectPromises())

      if (this.isLooping()) {
        Promise.all(getEffectPromises())
        this.activeLoopInterval = setInterval(
          (async () => {
            await Promise.all(getEffectPromises())
            await this.Init()
          }).bind(this),
          this.totalRuntime
        )
      } else {
        ;(this as SequenceSoundContainer).HandleStopped()
      }
    }

    playSequenceSounds.bind(this)()
  }

  Stop(): void {
    this.containers.forEach((c) => c.Stop())
    this.HandleStopped()
  }

  ChangeVolume(volume: number): void {
    this.containers.forEach((c) => c.ChangeVolume(volume))
  }

  Fade(ratio: number, fadeTime: number): void {
    this.containers.forEach((c) => c.Fade(ratio, fadeTime))
  }

  isSoundtrack(): boolean {
    return [...this.containers.values()].every((c) => c.Variant === 'Soundtrack')
  }

  private HandleStopped() {
    this.activeTimeouts.forEach((t) => clearTimeout(t))
    if (this.activeLoopInterval) {
      clearInterval(this.activeLoopInterval)
    }
    if (this.stoppedHandler) {
      this.stoppedHandler.handler(this.stoppedHandler.id, this)
    }
  }

  private isLooping(): boolean {
    return [...this.containers.values()].every(
      (c) => c.Variant === 'Looping' || c.Variant === 'Soundtrack'
    )
  }

  static ApiToSetupElements(elements: SoundGroupSequenceElement[]) {
    return elements.map<Promise<EffectGroup>>(async (e) => {
      if (e.type === 'delay') {
        // I found that, coming from a form, the delay can get converted into a string instead of a
        // number. Ensure that we have the right conversion here because JS is obnoxiuos and will
        // keep going without any issues if we send it a string instead.
        const getTimeAsNum = () => {
          if (typeof e.msToDelay === 'number') {
            return e.msToDelay
          }
          if (typeof e.msToDelay === 'string') {
            const parsedNum = Number.parseInt(e.msToDelay)
            if (!Number.isFinite(parsedNum)) {
              console.error(`Invalid delay number ${e.msToDelay}`)
              return 0
            }
            return parsedNum
          }
          return 0
        }

        return {
          type: 'delay',
          delayInMs: getTimeAsNum(),
          id: e.id
        }
      }

      const s = await window.audio.Groups.GetSounds({
        groupID: e.groupID
      })

      return {
        type: 'group',
        effects: s.sounds,
        groupID: e.groupID,
        id: e.id,
        variant: s.variant
      }
    })
  }
}
