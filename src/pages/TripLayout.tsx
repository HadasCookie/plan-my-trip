import { NavLink, Outlet, useParams, Link } from 'react-router-dom'
import {
  LayoutDashboard,
  Plane,
  Route,
  BedDouble,
  CalendarDays,
  Map as MapIcon,
  MapPin,
  LinkIcon,
  Wallet,
  ListChecks,
  Settings,
  ChevronLeft,
} from 'lucide-react'
import { useTrips } from '../store/useTrips'
import { cn, daysUntil, formatDate, tripStatus } from '../lib/utils'
import { gradientFor } from '../lib/colors'
import { Badge } from '../components/ui'

const NAV = [
  { to: '', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: 'flights', label: 'Flights', icon: Plane },
  { to: 'transport', label: 'Transport', icon: Route },
  { to: 'stays', label: 'Stays', icon: BedDouble },
  { to: 'itinerary', label: 'Itinerary', icon: CalendarDays },
  { to: 'map', label: 'Map', icon: MapIcon },
  { to: 'places', label: 'Places', icon: MapPin },
  { to: 'links', label: 'Links', icon: LinkIcon },
  { to: 'budget', label: 'Budget', icon: Wallet },
  { to: 'checklist', label: 'Checklist', icon: ListChecks },
  { to: 'settings', label: 'Settings', icon: Settings },
]

export default function TripLayout() {
  const { tripId } = useParams()
  const trip = useTrips((s) => s.trips.find((t) => t.id === tripId))

  if (!trip) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-slate-500">This trip could not be found.</p>
        <Link to="/" className="text-sm font-medium text-brand-700 hover:underline">
          ← Back to all trips
        </Link>
      </div>
    )
  }

  const status = tripStatus(trip.startDate, trip.endDate)
  const until = daysUntil(trip.startDate)

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="shrink-0 md:w-60 md:border-r md:border-slate-200">
        <div className={cn('bg-gradient-to-br p-4 text-white md:rounded-none', gradientFor(trip.coverColor))}>
          <Link
            to="/"
            className="mb-3 inline-flex items-center gap-1 text-xs font-medium text-white/80 hover:text-white"
          >
            <ChevronLeft size={14} /> All trips
          </Link>
          <h1 className="text-lg font-bold leading-tight">{trip.name}</h1>
          {trip.destination && <p className="text-sm text-white/80">{trip.destination}</p>}
          <p className="mt-1 text-xs text-white/70">
            {formatDate(trip.startDate, 'MMM d')} – {formatDate(trip.endDate, 'MMM d, yyyy')}
          </p>
          <div className="mt-2">
            {status === 'upcoming' && until > 0 && (
              <Badge className="bg-white/20 text-white">{until} days to go</Badge>
            )}
            {status === 'active' && <Badge className="bg-white/20 text-white">On trip now ✈</Badge>}
            {status === 'past' && <Badge className="bg-white/20 text-white">Completed</Badge>}
          </div>
        </div>

        {/* nav: horizontal scroll on mobile, vertical on desktop */}
        <nav className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200 bg-white p-2 md:flex-col md:border-b-0">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to || 'overview'}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-50 text-brand-800'
                    : 'text-slate-600 hover:bg-slate-100',
                )
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <main className="flex-1 bg-slate-50 px-4 py-6 sm:px-6">
        <Outlet context={{ trip }} />
      </main>
    </div>
  )
}
