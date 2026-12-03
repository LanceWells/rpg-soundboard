/**
 * Decides when the user is talking from a stream of mic levels.
 *
 * A raw "is it loud right now?" check reacts to every pop and click. Instead, the level has to stay
 * past the threshold for `attackMs` before the mouth opens - speech lasts longer than a click - and
 * stay below it for `holdMs` before it closes again, so the mouth doesn't flutter shut between
 * syllables.
 */
export type TalkDetectorOptions = {
  /**
   * How long the level must stay past the threshold before counting as talking.
   */
  attackMs: number
  /**
   * How long the level must stay below the threshold before talking stops.
   */
  holdMs: number
}

export type TalkDetector = {
  /**
   * Feeds in one reading and returns whether the user is talking.
   * @param levelDb The level of this reading.
   * @param thresholdDb The level that counts as loud.
   * @param elapsedMs Time since the previous reading.
   */
  update: (levelDb: number, thresholdDb: number, elapsedMs: number) => boolean
}

export function createTalkDetector(getOptions: () => TalkDetectorOptions): TalkDetector {
  let isTalking = false
  // How long it has been loud, or quiet, without a break.
  let loudMs = 0
  let quietMs = 0

  return {
    update(levelDb, thresholdDb, elapsedMs) {
      const { attackMs, holdMs } = getOptions()
      if (levelDb >= thresholdDb) {
        loudMs += elapsedMs
        quietMs = 0
      } else {
        quietMs += elapsedMs
        loudMs = 0
      }

      if (!isTalking && loudMs >= attackMs) {
        isTalking = true
      } else if (isTalking && quietMs >= holdMs) {
        isTalking = false
      }
      return isTalking
    }
  }
}
