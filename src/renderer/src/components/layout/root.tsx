import { createRouter, RouterProvider } from '@tanstack/react-router'
import { routeTree } from '../../routeTree.gen'

const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

declare module 'react' {
  interface InputHTMLAttributes<T> {
    // "Non-standard" option to allow folder selection. However, this has been supported in all
    // browsers for some time, and particularly so in chromium, which we're targeting specifically.
    webkitdirectory?: string
  }
}

/**
 * Root application layout that mounts the TanStack Router and provides the two-column grid shell.
 */
export function RootLayout() {
  return (
    <div
      className={`
      w-full
      h-full
      grid
      grid-cols-[288px_1fr]
    `}
    >
      <RouterProvider router={router} />
    </div>
  )
}
