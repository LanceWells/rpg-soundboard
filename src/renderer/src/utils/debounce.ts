/**
 * Creates a debounced wrapper around `callback` that delays invocation by `wait` milliseconds.
 */
export function debounce<T extends (...args: any) => any>(callback: T, wait: number) {
  let timeoutId: number | undefined = undefined
  return (...args: Parameters<T>) => {
    window.clearTimeout(timeoutId)
    timeoutId = window.setTimeout(() => {
      callback(...args)
    }, wait)
  }
}
