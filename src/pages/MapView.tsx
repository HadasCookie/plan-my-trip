import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Map as MapIcon, MapPin, Loader2, Crosshair } from 'lucide-react'
import { useCurrentTrip } from '../hooks/useTrip'
import { useTrips } from '../store/useTrips'
import { Button, Card, EmptyState } from '../components/ui'
import { TripMap } from '../components/TripMap'
import { geocodeMany } from '../lib/geocode'

export default function MapView() {
  const { tripId, trip } = useCurrentTrip()
  const updateDestination = useTrips((s) => s.updateDestination)
  const [locating, setLocating] = useState(false)

  if (!trip) return null

  const located = trip.destinations.filter((d) => typeof d.lat === 'number' && typeof d.lng === 'number')
  const missing = trip.destinations.filter((d) => d.place && typeof d.lat !== 'number')

  const locateAll = async () => {
    setLocating(true)
    await geocodeMany(
      missing.map((d) => ({ id: d.id, query: d.place })),
      (id, result) => {
        if (result) updateDestination(tripId, id, { lat: result.lat, lng: result.lng })
      },
    )
    setLocating(false)
  }

  if (trip.destinations.length === 0) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Map</h2>
        <EmptyState
          icon={<MapIcon size={36} />}
          title="No route to map yet"
          subtitle="Add the places you're visiting under Settings → Route, then come back to see them plotted with arrows."
          action={
            <Link to="../settings">
              <Button>
                <MapPin size={16} /> Add your route
              </Button>
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-900">Map</h2>
        {missing.length > 0 && (
          <Button onClick={locateAll} disabled={locating}>
            {locating ? <Loader2 size={16} className="animate-spin" /> : <Crosshair size={16} />}
            {locating ? 'Locating…' : `Locate ${missing.length} place${missing.length > 1 ? 's' : ''}`}
          </Button>
        )}
      </div>

      {located.length === 0 ? (
        <EmptyState
          icon={<Crosshair size={36} />}
          title="Plot your route on the map"
          subtitle="Tap “Locate places” to look up each destination's position (via OpenStreetMap) and draw the arrows between them."
          action={
            <Button onClick={locateAll} disabled={locating}>
              {locating ? <Loader2 size={16} className="animate-spin" /> : <Crosshair size={16} />}
              {locating ? 'Locating…' : 'Locate places'}
            </Button>
          }
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="h-[60vh] min-h-[360px] w-full">
              <TripMap destinations={trip.destinations} />
            </div>
          </Card>

          {/* legend + order */}
          <Card>
            <div className="flex flex-wrap items-center gap-4 p-4 text-sm">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full" style={{ background: '#0d9488' }} /> Stop
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full" style={{ background: '#d97706' }} /> Layover
              </span>
              <span className="text-slate-400">➤ shows travel direction · numbers show order</span>
              {missing.length > 0 && (
                <span className="ml-auto text-amber-600">{missing.length} not located yet</span>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
