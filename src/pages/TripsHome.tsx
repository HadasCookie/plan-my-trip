import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plane, Plus, MapPin, CalendarDays, Upload } from 'lucide-react'
import { useTrips } from '../store/useTrips'
import { TripForm, type TripFormValues } from '../components/TripForm'
import { Account } from '../components/Account'
import { Badge, Button, EmptyState } from '../components/ui'
import { cn, daysUntil, formatDate, formatMoney, tripStatus } from '../lib/utils'
import { gradientFor } from '../lib/colors'
import type { Trip } from '../types'

export default function TripsHome() {
  const trips = useTrips((s) => s.trips)
  const createTrip = useTrips((s) => s.createTrip)
  const importTrip = useTrips((s) => s.importTrip)
  const [showForm, setShowForm] = useState(false)
  const navigate = useNavigate()

  const sorted = useMemo(() => {
    const order = { active: 0, upcoming: 1, past: 2 }
    return [...trips].sort((a, b) => {
      const sa = order[tripStatus(a.startDate, a.endDate)]
      const sb = order[tripStatus(b.startDate, b.endDate)]
      if (sa !== sb) return sa - sb
      return (a.startDate || '').localeCompare(b.startDate || '')
    })
  }, [trips])

  const handleCreate = (v: TripFormValues) => {
    const id = createTrip(v)
    setShowForm(false)
    navigate(`/trip/${id}`)
  }

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as Trip
        const id = importTrip(data)
        navigate(`/trip/${id}`)
      } catch {
        alert('That file does not look like a valid Plan My Trip export.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white">
              <Plane size={18} />
            </span>
            <h1 className="text-2xl font-bold text-slate-900">Plan My Trip</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            All your flights, stays, plans and budget — in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Account />
          <label className="cursor-pointer">
            <input type="file" accept="application/json" className="hidden" onChange={handleImport} />
            <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Upload size={16} /> Import
            </span>
          </label>
          <Button onClick={() => setShowForm(true)}>
            <Plus size={16} /> New trip
          </Button>
        </div>
      </header>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Plane size={40} />}
          title="No trips yet"
          subtitle="Create your first trip to start planning flights, hotels, daily itineraries and budget."
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus size={16} /> Plan a trip
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((trip) => (
            <TripCard key={trip.id} trip={trip} />
          ))}
        </div>
      )}

      <TripForm open={showForm} onClose={() => setShowForm(false)} onSubmit={handleCreate} />
    </div>
  )
}

function TripCard({ trip }: { trip: Trip }) {
  const status = tripStatus(trip.startDate, trip.endDate)
  const until = daysUntil(trip.startDate)
  const spent = trip.expenses.reduce((s, e) => s + (e.amount || 0), 0)
  return (
    <Link
      to={`/trip/${trip.id}`}
      className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className={cn('relative h-28 bg-gradient-to-br p-4', gradientFor(trip.coverColor))}>
        <div className="absolute right-3 top-3">
          {status === 'active' && <Badge className="bg-white/25 text-white">Now ✈</Badge>}
          {status === 'upcoming' && until >= 0 && (
            <Badge className="bg-white/25 text-white">{until === 0 ? 'Today!' : `${until}d`}</Badge>
          )}
          {status === 'past' && <Badge className="bg-black/20 text-white">Done</Badge>}
        </div>
        <h3 className="absolute bottom-3 left-4 right-4 truncate text-lg font-bold text-white drop-shadow">
          {trip.name}
        </h3>
      </div>
      <div className="space-y-2 p-4">
        {trip.destination && (
          <p className="flex items-center gap-1.5 text-sm text-slate-600">
            <MapPin size={14} className="text-slate-400" /> {trip.destination}
          </p>
        )}
        <p className="flex items-center gap-1.5 text-sm text-slate-500">
          <CalendarDays size={14} className="text-slate-400" />
          {formatDate(trip.startDate, 'MMM d')} – {formatDate(trip.endDate, 'MMM d, yyyy')}
        </p>
        <div className="flex items-center gap-3 pt-1 text-xs text-slate-400">
          <span>{trip.flights.length} flights</span>
          <span>{trip.accommodations.length} stays</span>
          <span>{trip.places.length} places</span>
          {spent > 0 && <span className="ml-auto font-medium text-slate-500">{formatMoney(spent, trip.currency)}</span>}
        </div>
      </div>
    </Link>
  )
}
