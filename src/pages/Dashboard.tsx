import { Link } from 'react-router-dom'
import {
  Plane,
  Route,
  BedDouble,
  Wallet,
  CalendarDays,
  MapPin,
  LinkIcon,
  ArrowRight,
  CircleAlert,
  ListChecks,
} from 'lucide-react'
import { useCurrentTrip } from '../hooks/useTrip'
import { Card } from '../components/ui'
import {
  cn,
  daysUntil,
  datesBetween,
  formatDate,
  formatDateTime,
  formatMoney,
  tripStatus,
} from '../lib/utils'

export default function Dashboard() {
  const { trip } = useCurrentTrip()
  if (!trip) return null

  const status = tripStatus(trip.startDate, trip.endDate)
  const until = daysUntil(trip.startDate)
  const nights = Math.max(0, datesBetween(trip.startDate, trip.endDate).length - 1)

  const upcomingFlight = [...trip.flights]
    .filter((f) => f.segments[0]?.departISO)
    .sort((a, b) => (a.segments[0]?.departISO || '').localeCompare(b.segments[0]?.departISO || ''))[0]
  const ufFirst = upcomingFlight?.segments[0]
  const ufLast = upcomingFlight?.segments[upcomingFlight.segments.length - 1]
  const ufStops = upcomingFlight ? upcomingFlight.segments.length - 1 : 0

  const spent = trip.expenses.reduce((s, e) => s + (e.amount || 0), 0)
  const budgetPct = trip.budget > 0 ? Math.min(100, Math.round((spent / trip.budget) * 100)) : 0
  const activitiesCount = trip.days.reduce((s, d) => s + d.activities.length, 0)
  const toBook = (trip.transports || []).filter((t) => !t.booked).length
  const openTasks = (trip.checklist || []).filter((c) => c.category !== 'warning' && !c.done)
  const overdueTasks = openTasks.filter((c) => c.dueISO && daysUntil(c.dueISO) < 0)
  const nextDue = openTasks
    .filter((c) => c.dueISO)
    .sort((a, b) => a.dueISO.localeCompare(b.dueISO))[0]

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h2 className="text-xl font-bold text-slate-900">Overview</h2>

      {/* Countdown banner */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between p-5">
          <div>
            <p className="text-sm text-slate-500">
              {status === 'past' ? 'This trip is complete' : status === 'active' ? "You're on this trip" : 'Counting down to'}
            </p>
            <p className="text-lg font-semibold text-slate-900">{trip.name}</p>
            <p className="text-sm text-slate-500">
              {formatDate(trip.startDate, 'EEE, MMM d')} – {formatDate(trip.endDate, 'EEE, MMM d, yyyy')}
              {nights > 0 && <span className="text-slate-400"> · {nights} nights</span>}
            </p>
          </div>
          <div className="text-right">
            {status === 'upcoming' && (
              <>
                <p className="text-4xl font-extrabold text-brand-700">{until}</p>
                <p className="text-xs uppercase tracking-wide text-slate-400">
                  {until === 1 ? 'day to go' : 'days to go'}
                </p>
              </>
            )}
            {status === 'active' && <p className="text-3xl">✈️</p>}
            {status === 'past' && <p className="text-3xl">📸</p>}
          </div>
        </div>
      </Card>

      {/* Route (multi-city) */}
      {trip.destinations.length > 0 && (
        <Card>
          <SectionHeader to="settings" icon={<MapPin size={16} />} title="Your route" />
          <div className="no-scrollbar flex items-stretch gap-0 overflow-x-auto p-5">
            {trip.destinations.map((d, i) => (
              <div key={d.id} className="flex items-center">
                <div className="min-w-[120px]">
                  <p
                    className={cn(
                      'text-sm font-semibold',
                      d.kind === 'layover' ? 'text-amber-700' : 'text-slate-900',
                    )}
                  >
                    {d.place || 'Place'}
                    {d.kind === 'layover' && <span className="ml-1 text-xs font-normal text-amber-600">layover</span>}
                  </p>
                  <p className="text-xs text-slate-400">
                    {d.arriveISO ? formatDate(d.arriveISO, 'MMM d') : '—'}
                    {d.departISO && d.departISO !== d.arriveISO ? ` – ${formatDate(d.departISO, 'MMM d')}` : ''}
                  </p>
                </div>
                {i < trip.destinations.length - 1 && (
                  <ArrowRight size={16} className="mx-2 shrink-0 text-slate-300" />
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* "To book" reminder */}
      {toBook > 0 && (
        <Link
          to="transport"
          className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 transition hover:bg-amber-100"
        >
          <CircleAlert size={17} className="text-amber-600" />
          {toBook} transport item{toBook > 1 ? 's' : ''} still need{toBook > 1 ? '' : 's'} booking
          <ArrowRight size={15} className="ml-auto text-amber-400" />
        </Link>
      )}

      {/* Checklist reminder */}
      {openTasks.length > 0 && (
        <Link
          to="checklist"
          className={cn(
            'flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition',
            overdueTasks.length > 0
              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
          )}
        >
          <ListChecks size={17} className={overdueTasks.length > 0 ? 'text-red-500' : 'text-brand-700'} />
          {openTasks.length} open to-do{openTasks.length > 1 ? 's' : ''}
          {overdueTasks.length > 0 && ` · ${overdueTasks.length} overdue`}
          {nextDue && overdueTasks.length === 0 && ` · next: ${nextDue.title || 'item'} (${formatDate(nextDue.dueISO, 'MMM d')})`}
          <ArrowRight size={15} className="ml-auto text-slate-300" />
        </Link>
      )}

      {/* Quick stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatTile to="flights" icon={<Plane size={18} />} label="Flights" value={String(trip.flights.length)} />
        <StatTile to="transport" icon={<Route size={18} />} label="Transport" value={String(trip.transports.length)} />
        <StatTile to="stays" icon={<BedDouble size={18} />} label="Stays" value={String(trip.accommodations.length)} />
        <StatTile to="itinerary" icon={<CalendarDays size={18} />} label="Activities" value={String(activitiesCount)} />
        <StatTile to="places" icon={<MapPin size={18} />} label="Places" value={String(trip.places.length)} />
      </div>

      {/* Next flight */}
      <Card>
        <SectionHeader to="flights" icon={<Plane size={16} />} title="Next flight" />
        <div className="px-5 pb-5">
          {upcomingFlight && ufFirst && ufLast ? (
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-4">
              <div>
                <p className="font-semibold text-slate-900">
                  {ufFirst.fromAirport || '???'} → {ufLast.toAirport || '???'}
                </p>
                <p className="text-sm text-slate-500">
                  {upcomingFlight.label || 'Flight'}
                  {ufStops > 0 && ` · ${ufStops} stop${ufStops > 1 ? 's' : ''}`}
                  {ufFirst.departISO && ` · ${formatDateTime(ufFirst.departISO)}`}
                </p>
              </div>
              {ufFirst.seat && (
                <div className="text-right">
                  <p className="text-xs text-slate-400">Seat</p>
                  <p className="font-semibold text-slate-700">{ufFirst.seat}</p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No flights added yet.</p>
          )}
        </div>
      </Card>

      {/* Budget */}
      <Card>
        <SectionHeader to="budget" icon={<Wallet size={16} />} title="Budget" />
        <div className="px-5 pb-5">
          <div className="flex items-end justify-between">
            <p className="text-sm text-slate-500">
              Spent <span className="font-semibold text-slate-800">{formatMoney(spent, trip.currency)}</span>
              {trip.budget > 0 && (
                <span className="text-slate-400"> of {formatMoney(trip.budget, trip.currency)}</span>
              )}
            </p>
            {trip.budget > 0 && (
              <span className={cn('text-sm font-semibold', budgetPct > 100 ? 'text-red-600' : 'text-slate-700')}>
                {budgetPct}%
              </span>
            )}
          </div>
          {trip.budget > 0 && (
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={cn('h-full rounded-full transition-all', spent > trip.budget ? 'bg-red-500' : 'bg-brand-600')}
                style={{ width: `${budgetPct}%` }}
              />
            </div>
          )}
        </div>
      </Card>

      {/* Quick links */}
      {trip.links.length > 0 && (
        <Card>
          <SectionHeader to="links" icon={<LinkIcon size={16} />} title="Important links" />
          <div className="space-y-1 px-5 pb-4">
            {trip.links.slice(0, 5).map((l) => (
              <a
                key={l.id}
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-brand-700 hover:bg-slate-50"
              >
                <LinkIcon size={14} className="text-slate-400" />
                <span className="truncate">{l.title || l.url}</span>
              </a>
            ))}
          </div>
        </Card>
      )}

      {trip.notes && (
        <Card>
          <div className="p-5">
            <p className="mb-1 text-sm font-semibold text-slate-700">Notes</p>
            <p className="whitespace-pre-wrap text-sm text-slate-600">{trip.notes}</p>
          </div>
        </Card>
      )}
    </div>
  )
}

function StatTile({
  to,
  icon,
  label,
  value,
}: {
  to: string
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <Link
      to={to}
      className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-brand-300 hover:shadow"
    >
      <span className="text-brand-700">{icon}</span>
      <span className="text-2xl font-bold text-slate-900">{value}</span>
      <span className="text-xs text-slate-500">{label}</span>
    </Link>
  )
}

function SectionHeader({ to, icon, title }: { to: string; icon: React.ReactNode; title: string }) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between border-b border-slate-100 px-5 py-3 hover:bg-slate-50"
    >
      <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        <span className="text-brand-700">{icon}</span>
        {title}
      </span>
      <ArrowRight size={15} className="text-slate-300" />
    </Link>
  )
}
