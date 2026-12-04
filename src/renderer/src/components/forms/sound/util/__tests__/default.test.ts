import { describe, it, expect } from 'vitest'
import { aliasesFromRows, aliasRowsFrom } from '../default'

describe('alias rows', () => {
  it('turns aliases into rows and back', () => {
    const aliases = { 'Game 1': 'Cool Button', 'Game 2': 'Other Button' }
    expect(aliasesFromRows(aliasRowsFrom(aliases))).toEqual(aliases)
  })

  it('has no rows for a button without aliases', () => {
    expect(aliasRowsFrom(undefined)).toEqual([])
  })

  it('trims both sides and drops rows missing either', () => {
    const rows = [
      { alias: ' Game 1 ', name: ' Cool Button ' },
      { alias: 'Game 2', name: '   ' },
      { alias: '', name: 'Orphan name' },
      { alias: '', name: '' }
    ]
    expect(aliasesFromRows(rows)).toEqual({ 'Game 1': 'Cool Button' })
  })

  it('is undefined when no rows are left', () => {
    expect(aliasesFromRows([{ alias: '', name: '' }])).toBeUndefined()
  })
})
