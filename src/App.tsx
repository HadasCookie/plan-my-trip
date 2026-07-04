import { useEffect } from 'react'
import { RouterProvider, createHashRouter } from 'react-router-dom'
import { routes } from './routes'
import { useAuth } from './store/useAuth'
import { startSync, stopSync } from './lib/sync'

const router = createHashRouter(routes)

export default function App() {
  const init = useAuth((s) => s.init)
  const userId = useAuth((s) => s.user?.id)

  // load any existing session once
  useEffect(() => {
    init()
  }, [init])

  // start/stop cloud sync whenever the signed-in user changes
  useEffect(() => {
    if (userId) startSync(userId)
    return () => stopSync()
  }, [userId])

  return <RouterProvider router={router} />
}
