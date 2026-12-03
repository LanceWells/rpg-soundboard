import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { debounce } from '../debounce'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('debounce', () => {
  it('calls once, with the last arguments, after calls stop for the wait', () => {
    const callback = vi.fn()
    const debounced = debounce(callback, 400)

    debounced('a')
    vi.advanceTimersByTime(300)
    debounced('b')
    vi.advanceTimersByTime(300)
    expect(callback).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback).toHaveBeenCalledWith('b')
  })

  it('calls again for calls after the wait has passed', () => {
    const callback = vi.fn()
    const debounced = debounce(callback, 400)

    debounced(1)
    vi.advanceTimersByTime(400)
    debounced(2)
    vi.advanceTimersByTime(400)

    expect(callback.mock.calls).toEqual([[1], [2]])
  })
})
