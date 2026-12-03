import { GroupIcon } from '@renderer/components/icon/base'
import { ISoundGroup } from 'src/apis/audio/types/items'

/**
 * A group's icon, shrunk from its usual 120px to fit a timeline row. Shows a placeholder for a
 * group that no longer exists.
 */
export function SmallGroupIcon(props: { group: ISoundGroup | undefined }) {
  const { group } = props
  if (!group) {
    return <div className="w-14 h-14 shrink-0 rounded bg-error/30" title="Missing group" />
  }

  return (
    <div className="w-14 h-14 shrink-0 overflow-hidden">
      <div className="origin-top-left scale-[0.4667]">
        <GroupIcon icon={group.icon} />
      </div>
    </div>
  )
}
