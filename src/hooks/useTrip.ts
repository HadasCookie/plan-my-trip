import { useParams } from 'react-router-dom'
import { useTrips } from '../store/useTrips'
import type { Trip } from '../types'

/** Reactively select the current trip from the store based on the URL param. */
export function useCurrentTrip(): { tripId: string; trip: Trip | undefined } {
  const { tripId = '' } = useParams()
  const trip = useTrips((s) => s.trips.find((t) => t.id === tripId))
  return { tripId, trip }
}
