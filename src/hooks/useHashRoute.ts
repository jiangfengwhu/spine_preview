import { useEffect, useState } from 'react'

export type PreviewRoute = 'spine-browser' | 'monster-browser'

function getRoute(): PreviewRoute {
  const hash = window.location.hash.replace(/^#\/?/, '')
  if (hash === 'monster-browser') {
    return 'monster-browser'
  }

  return 'spine-browser'
}

export function useHashRoute() {
  const [route, setRoute] = useState<PreviewRoute>(getRoute)

  useEffect(() => {
    const onHashChange = () => setRoute(getRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return route
}

export function navigateTo(route: PreviewRoute) {
  window.location.hash = `#/${route}`
}
