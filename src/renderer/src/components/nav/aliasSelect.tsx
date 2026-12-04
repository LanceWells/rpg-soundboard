import { useShallow } from 'zustand/shallow'
import { useAudioStore } from '@renderer/stores/audio/audioStore'

/**
 * Picks which alias's names the board shows. "Default" shows the buttons' own names.
 */
export function AliasSelect() {
  const aliases = useAudioStore(useShallow((store) => store.getAliases()))
  const selectedAlias = useAudioStore((store) => store.selectedAlias)
  const setSelectedAlias = useAudioStore((store) => store.setSelectedAlias)

  return (
    <fieldset className="fieldset">
      <legend className="fieldset-legend">Aliases</legend>
      <select
        className="select"
        value={selectedAlias ?? ''}
        onChange={(e) => setSelectedAlias(e.target.value === '' ? null : e.target.value)}
        // Always shown, so the sidebar's layout doesn't shift once the first alias exists.
        disabled={aliases.length === 0}
        title={aliases.length === 0 ? "Give a button an alias on its edit page to add one" : undefined}
      >
        <option value="">Default</option>
        {aliases.map((alias) => (
          <option key={alias} value={alias}>
            {alias}
          </option>
        ))}
      </select>
    </fieldset>
  )
}
