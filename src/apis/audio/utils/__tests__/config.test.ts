import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

let appData: string

/**
 * Imports a fresh copy of the config module, which constructs the `AudioConfig` singleton against
 * an app data folder of this test's own.
 */
async function loadAudioConfig() {
  vi.resetModules()
  vi.doMock('../../../../utils/paths', () => ({ GetAppDataPath: () => appData }))
  return (await import('../config')).AudioConfig
}

beforeEach(() => {
  appData = mkdtempSync(path.join(tmpdir(), 'audio-config-'))
})

afterEach(() => {
  vi.doUnmock('../../../../utils/paths')
  rmSync(appData, { recursive: true, force: true })
})

describe('AudioConfig', () => {
  it('starts on a fresh install, with no audio.json yet', async () => {
    // Saving the defaults used to go through the overridden `Config` setter while the base class
    // was still constructing, before the group map existed, and crash.
    const config = await loadAudioConfig()

    expect(config.getAllGroups()).toEqual([])
    const saved = JSON.parse(readFileSync(path.join(appData, 'audio.json'), 'utf-8'))
    expect(saved).toEqual({ Groups: [], version: 3, pinnedSearches: [] })
  })

  it('loads an existing audio.json, groups included', async () => {
    const group = { id: 'grp-1', name: 'Grenade', type: 'source', effects: [], tags: [] }
    writeFileSync(
      path.join(appData, 'audio.json'),
      JSON.stringify({ Groups: [group], version: 3, pinnedSearches: [] })
    )

    const config = await loadAudioConfig()

    expect(config.getGroup('grp-1' as never)?.name).toBe('Grenade')
  })

  it('keeps its group lookups up to date when the config changes', async () => {
    const config = await loadAudioConfig()
    const group = { id: 'grp-2', name: 'Thunder', type: 'source', effects: [], tags: [] }

    config.Config = { ...config.Config, Groups: [group as never] }

    expect(config.getGroup('grp-2' as never)?.name).toBe('Thunder')
    expect(existsSync(path.join(appData, 'audio.json'))).toBe(true)
  })
})
