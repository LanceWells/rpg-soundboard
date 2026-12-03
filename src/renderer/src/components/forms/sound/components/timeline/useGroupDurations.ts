import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { isSourceGroup } from '@renderer/utils/typePredicates'
import { useEffect, useMemo, useState } from 'react'
import { GroupID } from 'src/apis/audio/types/groups'

/**
 * A group's length for drawing on the timeline: the length of its longest sound, since any of its
 * sounds may be the one that plays. `undefined` while loading; `null` if it couldn't be measured.
 */
export type GroupDuration = number | null | undefined

/**
 * Measures the longest sound in each of the given groups. Durations are read by the main process
 * (and cached there per file), so re-measuring the same groups is cheap.
 * @param groupIDs The groups to measure; duplicates are fine.
 */
export function useGroupDurations(groupIDs: GroupID[]): Map<GroupID, GroupDuration> {
  const groups = useAudioStore((store) => store.groups)
  const [durations, setDurations] = useState<Map<GroupID, number | null>>(new Map())

  // Re-measure when the set of groups (or any of their sound files) changes, not on every render.
  const effectKey = useMemo(() => {
    const unique = [...new Set(groupIDs)].sort()
    return unique
      .map((id) => {
        const group = groups.find((g) => g.id === id)
        const paths = group && isSourceGroup(group) ? group.effects.map((e) => e.path) : []
        return `${id}=${paths.join(',')}`
      })
      .join('|')
  }, [groupIDs, groups])

  useEffect(() => {
    let cancelled = false

    const unique = [...new Set(groupIDs)]
    for (const id of unique) {
      const group = groups.find((g) => g.id === id)
      if (!group || !isSourceGroup(group)) {
        setDurations((prev) => new Map(prev).set(id, null))
        continue
      }

      Promise.all(group.effects.map((e) => window.audio.Sounds.GetDuration({ path: e.path })))
        .then((results) => {
          const known = results.map((r) => r.durationMs).filter((d): d is number => d !== null)
          const longest = known.length > 0 ? Math.max(...known) : null
          if (!cancelled) {
            setDurations((prev) => new Map(prev).set(id, longest))
          }
        })
        .catch((err) => {
          console.error(`Could not measure group ${id}`, err)
          if (!cancelled) {
            setDurations((prev) => new Map(prev).set(id, null))
          }
        })
    }

    return () => {
      cancelled = true
    }
    // `effectKey` captures everything about `groupIDs`/`groups` that affects the result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectKey])

  return durations
}
