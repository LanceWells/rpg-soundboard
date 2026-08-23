import { Outlet, createRootRoute } from '@tanstack/react-router'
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
  const initialize = useAudioStore((store) => store.initialize)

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
