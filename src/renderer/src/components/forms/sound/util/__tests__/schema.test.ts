import { describe, it, expect } from 'vitest'
import { FormInputSchema } from '../schema'

const sequenceForm = (msToDelay: unknown, aliases: unknown = []) => ({
  type: 'sequence',
  request: {
    name: 'Grenades',
    tags: [],
    icon: { type: 'svg', name: 'grenade', foregroundColor: '#c0392b' },
    sequence: [
      { type: 'group', id: 'seq-1', groupID: 'grp-1' },
      { type: 'delay', id: 'seq-2', msToDelay },
      { type: 'group', id: 'seq-3', groupID: 'grp-1' }
    ]
  },
  aliases
})

describe('FormInputSchema (sequence delays)', () => {
  it('accepts numeric delays, as written by the timeline', () => {
    const result = FormInputSchema.safeParse(sequenceForm(-500))
    expect(result.success).toBe(true)
    expect((result.data as any).request.sequence[1].msToDelay).toBe(-500)
  })

  it('still accepts string delays, converting them to numbers', () => {
    const result = FormInputSchema.safeParse(sequenceForm('350'))
    expect(result.success).toBe(true)
    expect((result.data as any).request.sequence[1].msToDelay).toBe(350)
  })

  it('rejects delays that are not whole numbers', () => {
    expect(FormInputSchema.safeParse(sequenceForm('soon')).success).toBe(false)
    expect(FormInputSchema.safeParse(sequenceForm(12.5)).success).toBe(false)
  })
})

describe('FormInputSchema (aliases)', () => {
  it('accepts aliases, including blank rows (dropped on save)', () => {
    const rows = [
      { alias: 'Game 1', name: 'Cool Button' },
      { alias: '', name: '' }
    ]
    expect(FormInputSchema.safeParse(sequenceForm(0, rows)).success).toBe(true)
  })

  it('rejects the same alias twice, pointing at the repeat', () => {
    const rows = [
      { alias: 'Game 1', name: 'Cool Button' },
      { alias: ' Game 1 ', name: 'Other Button' }
    ]
    const result = FormInputSchema.safeParse(sequenceForm(0, rows))
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path).toEqual(['aliases', 1, 'alias'])
  })
})
