import { useTrips } from '../store/useTrips'
import type { Trip } from '../types'

/**
 * After calling an `addX()` action, grab the freshly-created item so the page
 * can immediately open it for editing. Centralises the store read that every
 * section page used to repeat.
 */
export function lastOf<T>(tripId: string, pick: (t: Trip) => T[]): T | undefined {
  const trip = useTrips.getState().trips.find((t) => t.id === tripId)
  return trip ? pick(trip).at(-1) : undefined
}
