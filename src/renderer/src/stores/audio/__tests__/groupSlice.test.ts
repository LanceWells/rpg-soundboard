import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { create } from 'zustand'
import type { ISoundGroup, SoundGroupSource, SoundGroupSequence } from 'src/apis/audio/types/items'
import type { GroupID } from 'src/apis/audio/types/groups'
import { createGroupSlice, GroupSlice, getDefaultGroup, getDefaultSequence } from '../groupSlice'
import type { SoundSlice } from '../soundSlice'

// ---------------------------------------------------------------------------
// Types for the window.audio mock
// ---------------------------------------------------------------------------
type MockAudio = {
  Groups: {
    GetAll: ReturnType<typeof vi.fn>
    GetPinnedSearches: ReturnType<typeof vi.fn>
    Get: ReturnType<typeof vi.fn>
    Create: ReturnType<typeof vi.fn>
    CreateBulk: ReturnType<typeof vi.fn>
    CreateSequence: ReturnType<typeof vi.fn>
    Update: ReturnType<typeof vi.fn>
    UpdateSequence: ReturnType<typeof vi.fn>
    Delete: ReturnType<typeof vi.fn>
    GetSounds: ReturnType<typeof vi.fn>
    UpdatePinnedSearches: ReturnType<typeof vi.fn>
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function makeGroupId(n: number): GroupID {
  return `grp-${n.toString().padStart(3, '0')}-000-000-000-000` as GroupID
}

const baseIcon = { type: 'svg' as const, name: 'moon', foregroundColor: '#ffffff' }

function makeGroup(id: GroupID, overrides: Partial<SoundGroupSource> = {}): SoundGroupSource {
  return {
    type: 'source',
    id,
    name: 'Test Group',
    icon: baseIcon,
    variant: 'Default',
    tags: [],
    effects: [],
    ...overrides
  }
}

// ---------------------------------------------------------------------------
// window.audio mock — set up fresh before each test, torn down after. Every
// window.audio call now crosses ipcRenderer.invoke, so every mock resolves a
// Promise rather than returning a value directly.
// ---------------------------------------------------------------------------
let mockAudio: MockAudio

beforeEach(() => {
  mockAudio = {
    Groups: {
      GetAll: vi.fn().mockResolvedValue({ groups: [] }),
      GetPinnedSearches: vi.fn().mockResolvedValue({ pinnedSearches: [] }),
      Get: vi.fn(),
      Create: vi.fn(),
      CreateBulk: vi.fn(),
      CreateSequence: vi.fn(),
      Update: vi.fn(),
      UpdateSequence: vi.fn(),
      Delete: vi.fn(),
      GetSounds: vi.fn().mockResolvedValue({ variant: 'Default', sounds: [] }),
      UpdatePinnedSearches: vi.fn().mockResolvedValue({})
    }
  }
  vi.stubGlobal('audio', mockAudio)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// ---------------------------------------------------------------------------
// Store factory — creates a fresh, isolated Zustand store using only the
// group slice, and seeds `groups`/`pinnedSearches` directly via `setState`.
// `groups`/`soughtGroups`/`pinnedSearches` start empty until `initialize()`
// resolves (it crosses IPC, so the store can't populate them synchronously at
// construction time anymore) - most tests don't care about that bootstrap
// itself, so they seed state directly; `initialize()` gets its own tests below.
//
// `createGroupSlice` now reads `playingGroups` off the combined store (its
// `updateSorting()` uses it), so `get()`/`set()` need the full `GroupSlice &
// SoundSlice` shape - these tests don't exercise playback at all, so the
// `SoundSlice` half is just a minimal stub to satisfy the type.
// ---------------------------------------------------------------------------
function createRawStore() {
  return create<GroupSlice & SoundSlice>()((...a) => ({
    ...createGroupSlice(...a),
    playingGroups: [],
    activeSoundtrack: null,
    soundscape: {} as SoundSlice['soundscape'],
    getSounds: vi.fn(),
    playGroup: vi.fn(),
    previewGroup: vi.fn(),
    stopGroup: vi.fn(),
    playNextSong: vi.fn(),
    setMusicVolume: vi.fn()
  }))
}

function createStore(groups: ISoundGroup[] = [], pinnedSearches: string[] = []) {
  const store = createRawStore()
  store.setState({ groups, pinnedSearches })
  store.getState().updateSorting()
  return store
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('GroupSlice', () => {
  describe('initial state', () => {
    it('starts with empty groups/soughtGroups/pinnedSearches before initialize() resolves', () => {
      const store = createRawStore()
      expect(store.getState().groups).toEqual([])
      expect(store.getState().soughtGroups).toEqual([])
      expect(store.getState().pinnedSearches).toEqual([])
    })

    it('initializes searchText as empty string', () => {
      const store = createStore()
      expect(store.getState().searchText).toBe('')
    })

    it('initializes sorting with empty soundTypes and empty search', () => {
      const store = createStore()
      expect(store.getState().sorting.soundTypes).toEqual([])
      expect(store.getState().sorting.search).toBe('')
    })
  })

  describe('initialize()', () => {
    it('loads groups from window.audio.Groups.GetAll()', async () => {
      const g = makeGroup(makeGroupId(1))
      mockAudio.Groups.GetAll.mockResolvedValue({ groups: [g] })
      const store = createRawStore()

      await store.getState().initialize()

      expect(store.getState().groups).toHaveLength(1)
      expect(store.getState().groups[0].id).toBe(g.id)
    })

    it('loads pinnedSearches from window.audio.Groups.GetPinnedSearches()', async () => {
      mockAudio.Groups.GetPinnedSearches.mockResolvedValue({
        pinnedSearches: ['combat', 'tavern']
      })
      const store = createRawStore()

      await store.getState().initialize()

      expect(store.getState().pinnedSearches).toEqual(['combat', 'tavern'])
    })

    it('populates soughtGroups', async () => {
      const g = makeGroup(makeGroupId(1))
      mockAudio.Groups.GetAll.mockResolvedValue({ groups: [g] })
      const store = createRawStore()

      await store.getState().initialize()

      expect(store.getState().soughtGroups).toHaveLength(1)
    })
  })

  describe('getGroup()', () => {
    it('returns the group from local state', () => {
      const g = makeGroup(makeGroupId(1))
      const store = createStore([g])
      const result = store.getState().getGroup(g.id)
      expect(result).toEqual(g)
    })

    it('throws when the group is not found', () => {
      const store = createStore()
      expect(() => store.getState().getGroup(makeGroupId(99))).toThrow()
    })
  })

  describe('getGroupSource()', () => {
    it('returns the group when it is a source type', () => {
      const g = makeGroup(makeGroupId(1))
      const store = createStore([g])
      const result = store.getState().getGroupSource(g.id)
      expect(result.type).toBe('source')
    })

    it('throws when the group is a sequence type', () => {
      const g: SoundGroupSequence = {
        type: 'sequence',
        id: makeGroupId(1),
        name: 'Seq',
        icon: baseIcon,
        variant: 'Sequence',
        tags: [],
        sequence: []
      }
      const store = createStore([g])
      expect(() => store.getState().getGroupSource(g.id)).toThrow()
    })
  })

  describe('addGroup()', () => {
    it('calls window.audio.Groups.Create and updates groups', async () => {
      const g = makeGroup(makeGroupId(1))
      const store = createStore()
      mockAudio.Groups.Create.mockResolvedValue({ group: g })
      mockAudio.Groups.GetAll.mockResolvedValue({ groups: [g] })

      await store.getState().addGroup({
        name: g.name,
        icon: g.icon,
        variant: g.variant,
        tags: [],
        effects: [],
        type: 'source'
      })

      expect(mockAudio.Groups.Create).toHaveBeenCalledTimes(1)
      expect(store.getState().groups).toHaveLength(1)
    })
  })

  describe('addBulkGroups()', () => {
    it('calls window.audio.Groups.CreateBulk and refreshes groups - regression test: the board used to only pick up bulk-created groups after an app restart, since bulkUpload/form.tsx called window.audio.Groups.CreateBulk directly instead of going through the store', async () => {
      const g1 = makeGroup(makeGroupId(1))
      const g2 = makeGroup(makeGroupId(2))
      const store = createStore()
      mockAudio.Groups.CreateBulk.mockResolvedValue({})
      mockAudio.Groups.GetAll.mockResolvedValue({ groups: [g1, g2] })

      await store.getState().addBulkGroups({
        commonTags: ['tag'],
        groups: []
      })

      expect(mockAudio.Groups.CreateBulk).toHaveBeenCalledWith({
        commonTags: ['tag'],
        groups: []
      })
      expect(store.getState().groups).toHaveLength(2)
    })
  })

  describe('deleteGroup()', () => {
    it('calls window.audio.Groups.Delete and updates groups', async () => {
      const g = makeGroup(makeGroupId(1))
      const store = createStore([g])
      mockAudio.Groups.Delete.mockResolvedValue({})
      mockAudio.Groups.GetAll.mockResolvedValue({ groups: [] })

      await store.getState().deleteGroup(g.id)

      expect(mockAudio.Groups.Delete).toHaveBeenCalledWith({ groupID: g.id })
      expect(store.getState().groups).toHaveLength(0)
    })
  })

  describe('updateGroup()', () => {
    it('calls window.audio.Groups.Update and refreshes groups', async () => {
      const g = makeGroup(makeGroupId(1))
      const updated = makeGroup(makeGroupId(1), { name: 'Updated' })
      const store = createStore([g])
      mockAudio.Groups.Update.mockResolvedValue({ group: updated })
      mockAudio.Groups.GetAll.mockResolvedValue({ groups: [updated] })

      await store.getState().updateGroup({
        groupID: g.id,
        name: 'Updated',
        icon: g.icon,
        variant: g.variant,
        tags: [],
        effects: [],
        type: 'source'
      })

      expect(mockAudio.Groups.Update).toHaveBeenCalledTimes(1)
      expect(store.getState().groups[0].name).toBe('Updated')
    })
  })

  describe('getTags()', () => {
    it('returns a Set of all tags from all groups', () => {
      const g1 = makeGroup(makeGroupId(1), { tags: ['combat', 'indoor'] })
      const g2 = makeGroup(makeGroupId(2), { tags: ['outdoor', 'combat'] })
      const store = createStore([g1, g2])

      const tags = store.getState().getTags()
      expect(tags).toBeInstanceOf(Set)
      expect(tags.has('combat')).toBe(true)
      expect(tags.has('indoor')).toBe(true)
      expect(tags.has('outdoor')).toBe(true)
      expect(tags.size).toBe(3)
    })

    it('returns an empty Set when no groups have tags', () => {
      const store = createStore()
      expect(store.getState().getTags().size).toBe(0)
    })
  })

  describe('toggleVariantFilter()', () => {
    it('adds a variant to soundTypes when not present', () => {
      const store = createStore()
      store.getState().toggleVariantFilter('Default')
      expect(store.getState().sorting.soundTypes).toContain('Default')
    })

    it('removes a variant from soundTypes when already present', () => {
      const store = createStore()
      store.getState().toggleVariantFilter('Default')
      store.getState().toggleVariantFilter('Default')
      expect(store.getState().sorting.soundTypes).not.toContain('Default')
    })

    it('can have multiple variants active at once', () => {
      const store = createStore()
      store.getState().toggleVariantFilter('Default')
      store.getState().toggleVariantFilter('Looping')
      expect(store.getState().sorting.soundTypes).toContain('Default')
      expect(store.getState().sorting.soundTypes).toContain('Looping')
    })
  })

  describe('setSorting()', () => {
    it('sets a sort order and clears it back to undefined', () => {
      const store = createStore()
      store.getState().setSorting({ type: 'name', order: 'asc' })
      expect(store.getState().sorting.sorting).toEqual({ type: 'name', order: 'asc' })
      store.getState().setSorting(undefined)
      expect(store.getState().sorting.sorting).toBeUndefined()
    })

    it('can set sort order to desc', () => {
      const store = createStore()
      store.getState().setSorting({ type: 'name', order: 'desc' })
      expect(store.getState().sorting.sorting?.order).toBe('desc')
    })
  })

  describe('searchForGroups()', () => {
    it('updates sorting.search', () => {
      const store = createStore()
      store.getState().searchForGroups('dragon', ['source'])
      expect(store.getState().sorting.search).toBe('dragon')
    })

    it('returns all groups when searchText is empty', () => {
      const groups = [makeGroup(makeGroupId(1)), makeGroup(makeGroupId(2))]
      const store = createStore(groups)
      store.getState().searchForGroups('', ['source'])
      expect(store.getState().soughtGroups).toHaveLength(2)
    })

    it('filters results when searchText matches group names', () => {
      const g1 = makeGroup(makeGroupId(1), { name: 'Dragon Roar' })
      const g2 = makeGroup(makeGroupId(2), { name: 'Tavern Music' })
      const store = createStore([g1, g2])
      store.getState().searchForGroups('Dragon', ['source'])
      expect(store.getState().soughtGroups.some((g) => g.name === 'Dragon Roar')).toBe(true)
    })
  })

  describe('setSearchText()', () => {
    it('updates searchText immediately', () => {
      const store = createStore()
      store.getState().setSearchText('test', true)
      expect(store.getState().searchText).toBe('test')
    })

    it('calls searchForGroups immediately when skipDebounce is true', () => {
      const groups = [makeGroup(makeGroupId(1), { name: 'Forest' })]
      const store = createStore(groups)
      store.getState().setSearchText('', true)
      expect(store.getState().soughtGroups).toHaveLength(1)
    })
  })

  describe('updatePinnedSearches()', () => {
    it('calls window.audio.Groups.UpdatePinnedSearches with the new searches and updates state', async () => {
      const store = createStore()

      await store.getState().updatePinnedSearches(['combat', 'exploration'])

      expect(mockAudio.Groups.UpdatePinnedSearches).toHaveBeenCalledWith({
        newPinnedSearches: ['combat', 'exploration']
      })
      expect(store.getState().pinnedSearches).toEqual(['combat', 'exploration'])
    })
  })

  describe('updateSorting()', () => {
    it('sorts groups ascending by name', () => {
      const gA = makeGroup(makeGroupId(1), { name: 'Alpha' })
      const gB = makeGroup(makeGroupId(2), { name: 'Beta' })
      const gC = makeGroup(makeGroupId(3), { name: 'Gamma' })
      const store = createStore([gC, gA, gB])

      store.getState().setSorting({ type: 'name', order: 'asc' })

      const names = store.getState().soughtGroups.map((g) => g.name)
      expect(names).toEqual(['Alpha', 'Beta', 'Gamma'])
    })

    it('sorts groups descending by name', () => {
      const gA = makeGroup(makeGroupId(1), { name: 'Alpha' })
      const gB = makeGroup(makeGroupId(2), { name: 'Beta' })
      const gC = makeGroup(makeGroupId(3), { name: 'Gamma' })
      const store = createStore([gA, gB, gC])

      store.getState().setSorting({ type: 'name', order: 'desc' })

      const names = store.getState().soughtGroups.map((g) => g.name)
      expect(names).toEqual(['Gamma', 'Beta', 'Alpha'])
    })

    it('filters by variant when soundTypes is set', () => {
      const gDef = makeGroup(makeGroupId(1), { variant: 'Default' })
      const gLoop = makeGroup(makeGroupId(2), { variant: 'Looping' })
      const store = createStore([gDef, gLoop])

      store.getState().toggleVariantFilter('Looping')

      const variants = store.getState().soughtGroups.map((g) => g.variant)
      expect(variants).toEqual(['Looping'])
    })
  })

  describe('getDefaultGroup()', () => {
    it('returns a group with type "source"', () => {
      expect(getDefaultGroup().type).toBe('source')
    })

    it('returns a group with empty effects', () => {
      expect(getDefaultGroup().effects).toEqual([])
    })

    it('returns a group with variant "Default"', () => {
      expect(getDefaultGroup().variant).toBe('Default')
    })
  })

  describe('getDefaultSequence()', () => {
    it('returns an object with an empty sequence array', () => {
      expect(getDefaultSequence().sequence).toEqual([])
    })

    it('returns an object with an empty name', () => {
      expect(getDefaultSequence().name).toBe('')
    })
  })
})

describe('GroupSlice aliases', () => {
  const cool = makeGroup(makeGroupId(1), { name: 'Zap', aliases: { 'Game 1': 'Cool Button' } })
  const plain = makeGroup(makeGroupId(2), { name: 'Mid' })

  it('starts on Default', () => {
    expect(createStore([cool, plain]).getState().selectedAlias).toBeNull()
  })

  it('collects every alias once, sorted', () => {
    const store = createStore([
      makeGroup(makeGroupId(1), { aliases: { 'Game 2': 'a', 'Game 1': 'b' } }),
      makeGroup(makeGroupId(2)),
      makeGroup(makeGroupId(3), { aliases: { 'Game 1': 'c', Campaign: 'd' } })
    ])
    expect(store.getState().getAliases()).toEqual(['Campaign', 'Game 1', 'Game 2'])
  })

  it('shows the name for the selected alias, falling back to the normal name', () => {
    const store = createStore([cool, plain])
    expect(store.getState().getDisplayName(cool)).toBe('Zap')

    store.getState().setSelectedAlias('Game 1')
    expect(store.getState().getDisplayName(cool)).toBe('Cool Button')
    expect(store.getState().getDisplayName(plain)).toBe('Mid')
  })

  it('searches the selected alias names as well as the normal names', () => {
    const store = createStore([cool, plain])
    store.getState().setSelectedAlias('Game 1')

    store.getState().searchForGroups('Cool Button', ['source'])
    expect(store.getState().soughtGroups.map((g) => g.id)).toEqual([cool.id])

    store.getState().searchForGroups('Zap', ['source'])
    expect(store.getState().soughtGroups.map((g) => g.id)).toEqual([cool.id])
  })

  it('ignores alias names while on Default', () => {
    const store = createStore([cool, plain])
    store.getState().searchForGroups('Cool Button', ['source'])
    expect(store.getState().soughtGroups).toEqual([])
  })

  it('sorts by the names the board shows', () => {
    const store = createStore([cool, plain])
    store.getState().setSorting({ type: 'name', order: 'asc' })
    // Default: "Mid" < "Zap".
    expect(store.getState().soughtGroups.map((g) => g.id)).toEqual([plain.id, cool.id])

    // Game 1: "Cool Button" < "Mid".
    store.getState().setSelectedAlias('Game 1')
    expect(store.getState().soughtGroups.map((g) => g.id)).toEqual([cool.id, plain.id])
  })

  it('goes back to Default when no button has the selected alias anymore', () => {
    const store = createStore([cool, plain])
    store.getState().setSelectedAlias('Game 1')

    store.setState({ groups: [{ ...cool, aliases: undefined }, plain] })
    store.getState().updateSorting()

    expect(store.getState().selectedAlias).toBeNull()
  })
})
