import { describe, it, expect } from 'vitest'
import { FormInputSchema } from '../schema'

const sequenceForm = (msToDelay: unknown) => ({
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
  }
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
