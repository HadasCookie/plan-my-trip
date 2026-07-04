import { type RouteObject, Navigate } from 'react-router-dom'
import TripsHome from './pages/TripsHome'
import TripLayout from './pages/TripLayout'
import Dashboard from './pages/Dashboard'
import Flights from './pages/Flights'
import Transport from './pages/Transport'
import Stays from './pages/Stays'
import Itinerary from './pages/Itinerary'
import MapView from './pages/MapView'
import Places from './pages/Places'
import Links from './pages/Links'
import Budget from './pages/Budget'
import Checklist from './pages/Checklist'
import TripSettings from './pages/TripSettings'

export const routes: RouteObject[] = [
  { path: '/', element: <TripsHome /> },
  {
    path: '/trip/:tripId',
    element: <TripLayout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'flights', element: <Flights /> },
      { path: 'transport', element: <Transport /> },
      { path: 'stays', element: <Stays /> },
      { path: 'itinerary', element: <Itinerary /> },
      { path: 'map', element: <MapView /> },
      { path: 'places', element: <Places /> },
      { path: 'links', element: <Links /> },
      { path: 'budget', element: <Budget /> },
      { path: 'checklist', element: <Checklist /> },
      { path: 'settings', element: <TripSettings /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
