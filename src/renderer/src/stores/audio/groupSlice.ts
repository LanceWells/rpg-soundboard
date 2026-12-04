import { IAudioRendererApi } from 'src/apis/audio/rendererInterface'
import { GroupID } from 'src/apis/audio/types/groups'
import {
  ISoundGroup,
  SoundGroupSequence,
  SoundGroupSequenceEditableFields,
  SoundGroupSource,
  SoundGroupTypes
} from 'src/apis/audio/types/items'
import { StateCreator } from 'zustand'
import { produce } from 'immer'
import { isSourceGroup } from '@renderer/utils/typePredicates'
import { debounce } from '@renderer/utils/debounce'
import fuse from 'fuse.js'
import { ColorOptions } from '@renderer/components/forms/sound/types'
import { SoundVariants } from 'src/apis/audio/types/soundVariants'
import { SoundSlice } from './soundSlice'

/**
 * Enumeration of the available sort field keys.
 */
export const SortType = {
  name: 0
}

/**
 * The key used to sort groups (currently only supports 'name').
 */
export type SortType = keyof typeof SortType

/**
 * Direction of a sort operation.
 */
export type SortOrder = 'asc' | 'desc'

/**
 * Describes a sort operation: which field and in which direction.
 */
export type SortVals = {
  type: SortType
  order: SortOrder
}

/**
 * The combined filter and sort state applied to the group list.
 */
export type SortFilterVal = {
  sorting?: SortVals
  soundTypes: SoundVariants[]
  search: string
}

/**
 * Zustand slice that manages the list of sound groups, searching, filtering, sorting, and CRUD operations.
 */
export interface GroupSlice {
  groups: ISoundGroup[]
  /**
   * Fetches the initial set of groups and pinned searches from `window.audio` and populates the
   * store. `groups`/`soughtGroups`/`pinnedSearches` start empty until this resolves - call once on
   * app mount.
   */
  initialize: () => Promise<void>
  /**
   * The set of IDs for groups that are actively playing a sound effect.
   */
  // playingGroups: GroupID[]
  sorting: SortFilterVal
  getGroup: (groupID: GroupID) => ISoundGroup
  getGroupSource: (groupID: GroupID) => SoundGroupSource
  addGroup: IAudioRendererApi['Groups']['Create']
  addSequence: IAudioRendererApi['Groups']['CreateSequence']
  addBulkGroups: IAudioRendererApi['Groups']['CreateBulk']
  updateGroup: IAudioRendererApi['Groups']['Update']
  updateSequencePartial: (
    groupID: GroupID,
    updatedFields: Partial<SoundGroupSequenceEditableFields>
  ) => Promise<void>
  deleteGroup: (id: GroupID) => Promise<void>
  searchForGroups: (searchText: string, types: SoundGroupTypes[]) => void
  soughtGroups: ISoundGroup[]
  getTags: () => Set<string>
  /**
   * Every alias any button has, sorted. There's no separate list: an alias exists while at least
   * one button has a name for it, like tags.
   */
  getAliases: () => string[]
  /**
   * The name the board shows for a group: its name for {@link selectedAlias} if it has one, else
   * its own name.
   */
  getDisplayName: (group: Pick<ISoundGroup, 'name' | 'aliases'>) => string
  toggleVariantFilter: (variant: SoundVariants) => void
  setSorting: (sorting: SortVals | undefined) => void
  updateSorting: () => void
  pinnedSearches: string[]
  updatePinnedSearches: (newSearches: string[]) => Promise<void>
  searchText: string
  setSearchText: (newText: string, skipDebounce?: boolean) => void
  /**
   * The alias whose names the board shows, or `null` for the buttons' own names ("Default"). Not
   * saved: every launch starts on Default.
   */
  selectedAlias: string | null
  setSelectedAlias: (alias: string | null) => void
}

/**
 * Factory function that creates the group management slice for the Zustand store.
 *
 * `window.audio` calls cross an `ipcRenderer.invoke` boundary, so they're all asynchronous now -
 * `groups`/`soughtGroups`/`pinnedSearches` start empty and are populated by {@link GroupSlice.initialize}.
 * `getGroup`/`getGroupSource` deliberately read from the already-loaded `groups` state rather than
 * re-fetching over IPC, since they're used as synchronous selectors (e.g. inside `useMemo`) in
 * several components.
 */
export const createGroupSlice: StateCreator<GroupSlice & SoundSlice, [], [], GroupSlice> = (
  set,
  get
) => ({
  groups: [],
  soughtGroups: [],
  pinnedSearches: [],
  sorting: {
    order: 'asc',
    soundTypes: [],
    search: ''
  },
  async initialize() {
    const [{ groups }, { pinnedSearches }] = await Promise.all([
      window.audio.Groups.GetAll(),
      window.audio.Groups.GetPinnedSearches({})
    ])

    set({ groups, pinnedSearches })
    get().updateSorting()
  },
  getTags() {
    const allTags = new Set(get().groups.flatMap<string>((g) => g.tags))
    return allTags
  },
  getAliases() {
    const aliases = new Set(get().groups.flatMap((g) => Object.keys(g.aliases ?? {})))
    return [...aliases].sort((a, b) => a.localeCompare(b))
  },
  getDisplayName(group) {
    const alias = get().selectedAlias
    return (alias !== null && group.aliases?.[alias]) || group.name
  },
  async addGroup(req) {
    const newGroup = await window.audio.Groups.Create(req)
    set({
      groups: (await window.audio.Groups.GetAll()).groups
    })
    get().updateSorting()

    return newGroup
  },
  async addSequence(req) {
    const newGroup = await window.audio.Groups.CreateSequence(req)
    const newGroups = (await window.audio.Groups.GetAll()).groups

    set({
      groups: newGroups
    })
    get().updateSorting()

    return newGroup
  },
  async addBulkGroups(req) {
    const result = await window.audio.Groups.CreateBulk(req)

    set({
      groups: (await window.audio.Groups.GetAll()).groups
    })
    get().updateSorting()

    return result
  },
  async deleteGroup(id) {
    await window.audio.Groups.Delete({
      groupID: id
    })

    set({
      groups: (await window.audio.Groups.GetAll()).groups
    })
    get().updateSorting()
  },
  getGroup(request) {
    const group = get().groups.find((g) => g.id === request)
    if (!group) {
      throw new Error(`Could not find a group with id ${request}`)
    }

    return group
  },
  getGroupSource(request) {
    const group = get().groups.find((g) => g.id === request)
    if (!group) {
      throw new Error(`Could not find a group with id ${request}`)
    }

    if (!isSourceGroup(group)) {
      throw new Error(`Found a group with id ${request}, but it isn't a sequence type`)
    }

    return group
  },
  async updateGroup(req) {
    const updatedGroup = await window.audio.Groups.Update(req)

    set({
      groups: (await window.audio.Groups.GetAll()).groups
    })
    get().updateSorting()

    return updatedGroup
  },
  async updateSequencePartial(groupID, updatedFields) {
    const currentGroup = get().groups.find((g) => g.id === groupID)

    if (!currentGroup) {
      return
    }

    const newGroup = produce(currentGroup, (draft) => {
      Object.assign(draft, updatedFields)
    }) as SoundGroupSequence

    await window.audio.Groups.UpdateSequence({
      groupID,
      ...newGroup
    })

    set({
      groups: (await window.audio.Groups.GetAll()).groups
    })
    get().updateSorting()
  },
  editingGroup: null,
  editingGroupID: undefined,
  // playingGroups: [],
  searchForGroups(searchText) {
    set({
      sorting: produce(get().sorting, (draft) => {
        draft.search = searchText
      })
    })

    get().updateSorting()
  },
  setSorting(sorting: SortVals | undefined) {
    set({
      sorting: produce(get().sorting, (draft) => {
        draft.sorting = sorting
      })
    })

    get().updateSorting()
  },
  toggleVariantFilter(variant) {
    set({
      sorting: produce(get().sorting, (draft) => {
        const hasVariant = new Set(draft.soundTypes).has(variant)
        if (!hasVariant) {
          draft.soundTypes.push(variant)
        } else {
          draft.soundTypes = draft.soundTypes.filter((v) => v !== variant)
        }
      })
    })

    get().updateSorting()
  },
  updateSorting() {
    // Back to Default if the selected alias was removed from the last button that had it.
    if (get().selectedAlias !== null && !get().getAliases().includes(get().selectedAlias!)) {
      set({ selectedAlias: null })
    }
    const { selectedAlias, getDisplayName } = get()

    const searchText = get().sorting.search
    const soughtGroups = searchGroups(get().groups, searchText, selectedAlias)

    const sorting = get().sorting
    const filteredGroups = soughtGroups.filter(filterToVariants(sorting.soundTypes))
    const sortedGroups = sorting.sorting
      ? filteredGroups.toSorted(sortGroups(sorting.sorting.order, sorting.sorting.type, getDisplayName))
      : filteredGroups

    // Show any groups that are playing that aren't actively shown by the current search/filter
    // criteria.
    const filteredGroupIDs = new Set(filteredGroups.map((g) => g.id))
    const playingGroupObjs = get().groups.filter(
      (g) => get().playingGroups.includes(g.id) && !filteredGroupIDs.has(g.id)
    )
    const sortedPlayingGroups = sorting.sorting
      ? playingGroupObjs.toSorted(
          sortGroups(sorting.sorting.order, sorting.sorting.type, getDisplayName)
        )
      : playingGroupObjs

    const groupsToShow = [...sortedPlayingGroups, ...sortedGroups]

    set({
      soughtGroups: groupsToShow
    })
  },
  async updatePinnedSearches(newSearches) {
    await window.audio.Groups.UpdatePinnedSearches({
      newPinnedSearches: newSearches
    })

    set({
      pinnedSearches: newSearches,
      groups: (await window.audio.Groups.GetAll()).groups
    })
    get().updateSorting()
  },
  searchText: '',
  setSearchText(newText, skipDebounce) {
    set({
      searchText: newText
    })

    if (skipDebounce) {
      get().searchForGroups(newText, ['source', 'sequence'])
    } else {
      debouncedSearch(get, newText)
    }
  },
  selectedAlias: null,
  setSelectedAlias(alias) {
    set({ selectedAlias: alias })
    get().updateSorting()
  }
})

/**
 * Returns default field values for a new source-type sound group.
 */
export const getDefaultGroup = (): Omit<SoundGroupSource, 'id'> => ({
  type: 'source',
  effects: [],
  icon: {
    type: 'svg',
    foregroundColor: ColorOptions.white,
    name: 'moon'
  },
  name: '',
  variant: 'Default',
  tags: []
})

/**
 * Returns default field values for a new sequence-type sound group.
 */
export const getDefaultSequence = (): SoundGroupSequenceEditableFields => ({
  icon: {
    type: 'svg',
    foregroundColor: ColorOptions.white,
    name: 'moon'
  },
  name: '',
  sequence: [],
  tags: []
})

/**
 * Returns a predicate that filters groups to only those matching the given variant list (no filter if empty).
 */
function filterToVariants(variants: SoundVariants[] | undefined): (group: ISoundGroup) => boolean {
  return (group) => {
    if (variants === undefined || variants.length === 0) {
      return true
    }

    return variants.includes(group.variant)
  }
}

/**
 * Returns a comparator function for sorting groups by the given field and order.
 * @param nameOf The name to sort a group by: the one the board shows ({@link GroupSlice.getDisplayName}).
 */
function sortGroups(
  order: SortOrder,
  type: SortType | undefined,
  nameOf: (group: ISoundGroup) => string
): (a: ISoundGroup, b: ISoundGroup) => number {
  const moreVal = order === 'asc' ? -1 : 1
  const lessVal = order === 'asc' ? 1 : -1

  switch (type) {
    case 'name': {
      return (a, b) => {
        const upperA = nameOf(a).toUpperCase()
        const upperB = nameOf(b).toUpperCase()
        if (upperA > upperB) {
          return lessVal
        }
        if (upperA < upperB) {
          return moreVal
        }
        return 0
      }
    }
    default: {
      return () => 0
    }
  }
}

/**
 * Performs a fuzzy search over `groups` by name, tags, and variant; returns all groups when the query is empty.
 * While an alias is selected, also matches each group's name for that alias.
 */
function searchGroups(groups: ISoundGroup[], searchText: string, alias: string | null) {
  if (searchText === '') {
    return groups
  }

  const fuseSearch = new fuse<ISoundGroup>(groups, {
    keys: [
      'name',
      'tags',
      'variant',
      { name: 'aliasName', getFn: (g) => (alias !== null && g.aliases?.[alias]) || '' }
    ],
    threshold: 0.1
  })

  const results = fuseSearch.search(searchText)

  results.reduce((acc, curr) => {
    if (acc.has(curr.item.id)) {
      console.error('duplicate group')
    }

    acc.set(curr.item.id, curr.item)

    return acc
  }, new Map<string, ISoundGroup>())

  const soughtGroups = results.map((r) => r.item)
  return soughtGroups
}

/**
 * Debounced search that triggers a group search 500 ms after the user stops typing.
 */
const debouncedSearch = debounce((get: () => GroupSlice, newText: string) => {
  get().searchForGroups(newText, ['source', 'sequence'])
}, 500)
