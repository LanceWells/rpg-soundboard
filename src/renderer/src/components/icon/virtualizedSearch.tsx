import { ComponentType, CSSProperties, JSX, useEffect, useRef, useState } from 'react'
import { useDebounce } from 'use-debounce'
import { useVirtualizer } from '@tanstack/react-virtual'
import { twMerge } from 'tailwind-merge'

/**
 * Props for {@link VirtualizedSearch}. Controls the search callback, the component used to render each result row, and the row height estimator.
 */
export type VirtualizedSearchProps<T extends JSX.IntrinsicAttributes & { style: CSSProperties }> = {
  className?: string
  /**
   * May return results directly or a `Promise` of them (e.g. when the search itself goes through
   * `window.audio`, which crosses IPC).
   */
  onSearch: (searchText: string) => T[] | Promise<T[]>
  RenderItem: ComponentType<T>
  estimateSize: (index: number) => number
}

/**
 * Generic debounced search input paired with a virtualized results list.
 */
export default function VirtualizedSearch<
  T extends JSX.IntrinsicAttributes & { style: CSSProperties }
>(props: VirtualizedSearchProps<T>) {
  const { className, onSearch, RenderItem, estimateSize } = props

  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebounce(search, 500)
  const parentRef = useRef<HTMLDivElement | null>(null)
  const [searchItems, setSearchItems] = useState<T[]>([])

  useEffect(() => {
    let cancelled = false

    parentRef.current?.scrollTo({ top: 0 })
    Promise.resolve(onSearch(debouncedSearch)).then((results) => {
      if (!cancelled) {
        setSearchItems(results)
      }
    })

    return () => {
      cancelled = true
    }
    // Intentionally excludes `onSearch` - callers pass a new closure every render, and
    // re-searching should only happen when the (debounced) query text changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const rowVirtualizer = useVirtualizer({
    count: searchItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize,
    overscan: 20,
    gap: 10
  })

  return (
    <div
      className={twMerge(
        `
          min-w-96
          h-[340px]
          max-h-[340px]
          grid
          grid-rows-[min-content_1fr]
        `,
        className
      )}
    >
      <input
        onChange={(e) => {
          setSearch(e.target.value)
        }}
        placeholder="Search"
        className="input bg-slate-300 dark:bg-black w-full rounded-b-none z-10"
        value={search}
      />
      <div
        ref={parentRef}
        className="overflow-y-scroll bg-base-300 p-6 rounded-md relative rounded-t-none"
      >
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative'
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualItem) => (
            <RenderItem
              {...searchItems[virtualItem.index]}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                height: `${virtualItem.size}px`,
                transform: `translateY(${virtualItem.start}px)`
              }}
              key={virtualItem.key}
            />
          ))}
        </div>
        <i
          className={`
            ${debouncedSearch.length > 0 && searchItems.length === 0 ? 'visible' : 'hidden'}
            absolute
            top-1/2
            left-1/2
            -translate-1/2
          `}
        >
          No results
        </i>
      </div>
    </div>
  )
}
