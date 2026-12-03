import { Outlet, createRootRoute, useRouterState } from '@tanstack/react-router'
import { useMicMonitor } from '@renderer/avatar/useMicMonitor'
import { useEffect } from 'react'
import { Nav } from '@renderer/components/nav/nav'
import { useAudioStore } from '@renderer/stores/audio/audioStore'
import { applyOutputDeviceSettings } from '@renderer/rpgAudioEngine/applyOutputDevices'
// import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'

export const Route = createRootRoute({
  component: RootComponent
})

/**
 * Root route component. Fetches the initial set of groups/pinned searches once on mount - `window.audio`
 * now crosses IPC, so the store can't populate this synchronously at construction time.
 */
function RootComponent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  // The OBS overlays run in OBS's own browser, with no preload bridge (`window.audio` etc.),
  // so it gets a bare page with none of the app around it.
  if (pathname.startsWith('/overlay')) {
    return <Outlet />
  }

  return <AppLayout />
}

/**
 * The app as seen in its own window: the nav beside the current page.
 */
function AppLayout() {
  const initialize = useAudioStore((store) => store.initialize)
  // Listen to the mic for the character overlays whenever the app is open, on any page.
  useMicMonitor()

  useEffect(() => {
    initialize()
    applyOutputDeviceSettings()
  }, [initialize])

  return (
    <>
      <Nav />
      <Outlet />
      {/* <TanStackRouterDevtools /> */}
    </>
  )
}
