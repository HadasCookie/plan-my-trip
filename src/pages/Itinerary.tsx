import { useEffect, useRef, useState } from 'react'
import {
  CalendarDays,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Plane,
  Route,
  LogIn,
  LogOut,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCurrentTrip } from '../hooks/useTrip'
import { useTrips } from '../store/useTrips'
import { Button, Card, EmptyState, Field, Input, Modal, SaveCancelFooter, Select, Textarea } from '../components/ui'
import { cn, formatDate, formatMoney, placeForDate } from '../lib/utils'
import type { Activity, ActivityCategory, Trip } from '../types'

// A read-only event pulled from the trip's flights / transport / stays, shown
// inline on the day it happens so each day reads as one chronological plan.
interface DayEvent {
  id: string
  time: string // "HH:mm" used for sorting; "" sorts last
  showTime: boolean
  title: string
  sub: string
  tone: 'flight' | 'transport' | 'checkin' | 'checkout'
  to: string // tab to jump to
}

const EVENT_TONE: Record<DayEvent['tone'], { cls: string; Icon: typeof Plane }> = {
  flight: { cls: 'bg-sky-100 text-sky-700', Icon: Plane },
  transport: { cls: 'bg-indigo-100 text-indigo-700', Icon: Route },
  checkin: { cls: 'bg-violet-100 text-violet-700', Icon: LogIn },
  checkout: { cls: 'bg-violet-100 text-violet-700', Icon: LogOut },
}

const dPart = (iso: string) => iso.slice(0, 10)
const tPart = (iso: string) => iso.slice(11, 16)

/** Gather flights, transport and hotel check-in/out that fall on a given date. */
function bookingEventsForDate(trip: Trip, dateISO: string): DayEvent[] {
  const out: DayEvent[] = []
  trip.flights.forEach((f) => {
    f.segments.forEach((s) => {
      if (s.departISO && dPart(s.departISO) === dateISO) {
        out.push({
          id: s.id + ':dep',
          time: tPart(s.departISO),
          showTime: true,
          title: `${s.fromAirport || 'Flight'} → ${s.toAirport || ''}`,
          sub: [f.label, [s.airline, s.flightNo].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || 'Flight departs',
          tone: 'flight',
          to: '../flights',
        })
      }
      if (s.arriveISO && dPart(s.arriveISO) === dateISO && dPart(s.arriveISO) !== dPart(s.departISO)) {
        out.push({
          id: s.id + ':arr',
          time: tPart(s.arriveISO),
          showTime: true,
          title: `Arrive ${s.toAirport || ''}`,
          sub: [s.airline, s.flightNo].filter(Boolean).join(' ') || 'Flight arrives',
          tone: 'flight',
          to: '../flights',
        })
      }
    })
  })
  trip.transports.forEach((t) => {
    if (t.departISO && dPart(t.departISO) === dateISO) {
      out.push({
        id: t.id,
        time: tPart(t.departISO),
        showTime: true,
        title: `${t.from || ''} → ${t.to || ''}`.trim() === '→' ? t.label || 'Transport' : `${t.from || '?'} → ${t.to || '?'}`,
        sub: [t.label, t.provider, t.booked ? '' : 'to book'].filter(Boolean).join(' · '),
        tone: 'transport',
        to: '../transport',
      })
    }
  })
  trip.accommodations.forEach((a) => {
    if (a.checkOutISO && dPart(a.checkOutISO) === dateISO) {
      out.push({ id: a.id + ':out', time: '11:00', showTime: false, title: `Check out — ${a.name || 'stay'}`, sub: a.address || '', tone: 'checkout', to: '../stays' })
    }
    if (a.checkInISO && dPart(a.checkInISO) === dateISO) {
      out.push({ id: a.id + ':in', time: '15:00', showTime: false, title: `Check in — ${a.name || 'stay'}`, sub: a.address || '', tone: 'checkin', to: '../stays' })
    }
  })
  return out
}

const CATEGORY_META: Record<ActivityCategory, { label: string; cls: string; emoji: string }> = {
  sightseeing: { label: 'Sightseeing', cls: 'bg-sky-100 text-sky-700', emoji: '📷' },
  food: { label: 'Food', cls: 'bg-orange-100 text-orange-700', emoji: '🍜' },
  transport: { label: 'Transport', cls: 'bg-slate-200 text-slate-700', emoji: '🚆' },
  activity: { label: 'Activity', cls: 'bg-emerald-100 text-emerald-700', emoji: '🎟️' },
  adventure: { label: 'Adventure', cls: 'bg-rose-100 text-rose-700', emoji: '🧗' },
  rest: { label: 'Rest', cls: 'bg-indigo-100 text-indigo-700', emoji: '😴' },
  shopping: { label: 'Shopping', cls: 'bg-pink-100 text-pink-700', emoji: '🛍️' },
  other: { label: 'Other', cls: 'bg-slate-100 text-slate-600', emoji: '📌' },
}

// Never crash on a category the app doesn't recognise (e.g. imported data).
const catMeta = (c: string) => CATEGORY_META[c as ActivityCategory] || CATEGORY_META.other

function sortActivities(list: Activity[]): Activity[] {
  return [...list].sort((a, b) => {
    if (!a.time && !b.time) return 0
    if (!a.time) return 1
    if (!b.time) return -1
    return a.time.localeCompare(b.time)
  })
}

export default function Itinerary() {
  const { tripId, trip } = useCurrentTrip()
  const addActivity = useTrips((s) => s.addActivity)
  const updateActivity = useTrips((s) => s.updateActivity)
  const deleteActivity = useTrips((s) => s.deleteActivity)
  const updateTrip = useTrips((s) => s.updateTrip)
  const syncDays = useTrips((s) => s.syncDays)

  const [activeDayId, setActiveDayId] = useState<string>('')
  const [editing, setEditing] = useState<Activity | null>(null)
  const [createdId, setCreatedId] = useState<string | null>(null) // discard unsaved new activity on cancel
  const stripRef = useRef<HTMLDivElement>(null)
  const activeChipRef = useRef<HTMLButtonElement>(null)

  // Keep the selected day chip visible in the horizontal strip.
  useEffect(() => {
    activeChipRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [activeDayId])

  const scrollStrip = (dir: -1 | 1) =>
    stripRef.current?.scrollBy({ left: dir * 260, behavior: 'smooth' })

  // Make sure days exist for the trip's range.
  useEffect(() => {
    if (trip && trip.days.length === 0 && trip.startDate && trip.endDate) {
      syncDays(tripId)
    }
  }, [trip, tripId, syncDays])

  useEffect(() => {
    if (trip && trip.days.length && !trip.days.some((d) => d.id === activeDayId)) {
      setActiveDayId(trip.days[0].id)
    }
  }, [trip, activeDayId])

  if (!trip) return null

  if (trip.days.length === 0) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Itinerary</h2>
        <EmptyState
          icon={<CalendarDays size={36} />}
          title="Set your trip dates first"
          subtitle="Once your trip has a start and end date, each day will appear here so you can plan it hour by hour."
        />
      </div>
    )
  }

  const day = trip.days.find((d) => d.id === activeDayId) || trip.days[0]
  const activities = sortActivities(day.activities)
  const dayIndex = trip.days.findIndex((d) => d.id === day.id)
  const dayTotal = day.activities.reduce((s, a) => s + (a.cost || 0), 0)

  // Merge editable activities with read-only booking events (flights, transport, stays).
  const events = bookingEventsForDate(trip, day.dateISO)
  const timeline = [
    ...activities.map((a) => ({ kind: 'activity' as const, time: a.time, a })),
    ...events.map((e) => ({ kind: 'event' as const, time: e.time, e })),
  ].sort((x, y) => {
    if (!x.time && !y.time) return 0
    if (!x.time) return 1
    if (!y.time) return -1
    return x.time.localeCompare(y.time)
  })

  const openNew = () => {
    addActivity(tripId, day.id)
    const fresh = useTrips
      .getState()
      .trips.find((t) => t.id === tripId)
      ?.days.find((d) => d.id === day.id)
      ?.activities.at(-1)
    if (fresh) {
      setEditing(fresh)
      setCreatedId(fresh.id)
    }
  }

  // discard a just-created activity if the user cancels without saving
  const cancelEdit = () => {
    if (createdId) deleteActivity(tripId, day.id, createdId)
    setEditing(null)
    setCreatedId(null)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">Itinerary</h2>
        <Button onClick={openNew}>
          <Plus size={16} /> Add activity
        </Button>
      </div>

      {/* Day selector */}
      <div className="relative">
        <button
          onClick={() => scrollStrip(-1)}
          className="absolute left-0 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-200 bg-white p-1.5 text-slate-500 shadow-sm hover:bg-slate-50"
          aria-label="Earlier days"
        >
          <ChevronLeft size={18} />
        </button>
        <div
          ref={stripRef}
          onWheel={(e) => {
            if (e.deltaY !== 0) stripRef.current?.scrollBy({ left: e.deltaY })
          }}
          className="no-scrollbar flex gap-2 overflow-x-auto scroll-smooth px-9 pb-1"
        >
          {trip.days.map((d, i) => (
            <button
              key={d.id}
              ref={d.id === day.id ? activeChipRef : undefined}
              onClick={() => setActiveDayId(d.id)}
              className={cn(
                'flex shrink-0 flex-col items-start rounded-xl border px-3 py-2 text-left transition',
                d.id === day.id
                  ? 'border-brand-600 bg-brand-50'
                  : 'border-slate-200 bg-white hover:border-slate-300',
              )}
            >
              <span className={cn('text-xs font-semibold', d.id === day.id ? 'text-brand-700' : 'text-slate-400')}>
                Day {i + 1}
              </span>
              <span className="text-sm font-medium text-slate-800">{formatDate(d.dateISO, 'EEE, MMM d')}</span>
              {placeForDate(trip.destinations, d.dateISO) ? (
                <span className="max-w-[110px] truncate text-xs text-brand-600">
                  {placeForDate(trip.destinations, d.dateISO)}
                </span>
              ) : (
                d.activities.length > 0 && (
                  <span className="text-xs text-slate-400">{d.activities.length} planned</span>
                )
              )}
            </button>
          ))}
        </div>
        <button
          onClick={() => scrollStrip(1)}
          className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-200 bg-white p-1.5 text-slate-500 shadow-sm hover:bg-slate-50"
          aria-label="Later days"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Day header with optional title */}
      <Card>
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="flex-1">
            <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <span>Day {dayIndex + 1} · {formatDate(day.dateISO, 'EEEE, MMM d')}</span>
              {placeForDate(trip.destinations, day.dateISO) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium normal-case text-brand-700">
                  <MapPin size={11} /> {placeForDate(trip.destinations, day.dateISO)}
                </span>
              )}
            </p>
            <input
              value={day.title}
              onChange={(e) =>
                updateTrip(tripId, {
                  days: trip.days.map((d) => (d.id === day.id ? { ...d, title: e.target.value } : d)),
                })
              }
              placeholder="Add a day theme (optional)…"
              className="mt-0.5 w-full border-none bg-transparent text-lg font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-300 focus:outline-none"
            />
          </div>
          {dayTotal > 0 && (
            <div className="text-right">
              <p className="text-xs text-slate-400">Day cost</p>
              <p className="font-semibold text-slate-700">{formatMoney(dayTotal, trip.currency)}</p>
            </div>
          )}
          <div className="flex shrink-0 gap-1">
            <button
              onClick={() => dayIndex > 0 && setActiveDayId(trip.days[dayIndex - 1].id)}
              disabled={dayIndex === 0}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Previous day"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => dayIndex < trip.days.length - 1 && setActiveDayId(trip.days[dayIndex + 1].id)}
              disabled={dayIndex === trip.days.length - 1}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Next day"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </Card>

      {/* Unified day timeline: flights, transport, stays + your activities */}
      {timeline.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={32} />}
          title="Nothing planned for this day"
          subtitle="Add activities with a time to build your hour-by-hour plan."
          action={
            <Button onClick={openNew}>
              <Plus size={16} /> Add activity
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {timeline.map((item) => {
            if (item.kind === 'event') {
              const e = item.e
              const tone = EVENT_TONE[e.tone] || EVENT_TONE.transport
              return (
                <Link
                  key={e.id}
                  to={e.to}
                  className="flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="flex w-14 shrink-0 items-center justify-center">
                    <span className="text-sm font-bold text-slate-500">{e.showTime && e.time ? e.time : ''}</span>
                  </div>
                  <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', tone.cls)}>
                    <tone.Icon size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-800">{e.title}</p>
                    {e.sub && <p className="truncate text-xs text-slate-400">{e.sub}</p>}
                  </div>
                  <ChevronRight size={15} className="shrink-0 text-slate-300" />
                </Link>
              )
            }
            const a = item.a
            const meta = catMeta(a.category)
            return (
              <div
                key={a.id}
                className={cn(
                  'flex items-stretch gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm',
                  a.done && 'opacity-60',
                )}
              >
                <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-slate-50 py-1">
                  <span className="text-sm font-bold text-slate-700">{a.time || '—'}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', meta.cls)}>
                      {meta.emoji} {meta.label}
                    </span>
                    {a.cost > 0 && <span className="text-xs text-slate-400">{formatMoney(a.cost, trip.currency)}</span>}
                  </div>
                  <p className={cn('mt-1 font-semibold text-slate-900', a.done && 'line-through')}>
                    {a.title || 'Untitled'}
                  </p>
                  {(a.location || a.url) && (
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-slate-500">
                      {a.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} className="text-slate-400" /> {a.location}
                        </span>
                      )}
                      {a.url && (
                        <a href={a.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                          <ExternalLink size={13} /> Link
                        </a>
                      )}
                    </div>
                  )}
                  {a.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">{a.notes}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-center gap-1">
                  <input
                    type="checkbox"
                    checked={a.done}
                    onChange={(e) => updateActivity(tripId, day.id, a.id, { done: e.target.checked })}
                    className="mt-1 h-4 w-4 cursor-pointer accent-brand-600"
                    title="Mark done"
                  />
                  <button
                    onClick={() => {
                      setEditing(a)
                      setCreatedId(null)
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => deleteActivity(tripId, day.id, a.id)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editing && (
        <ActivityModal
          activity={editing}
          currency={trip.currency}
          onClose={cancelEdit}
          onSave={(patch) => {
            updateActivity(tripId, day.id, editing.id, patch)
            setEditing(null)
            setCreatedId(null)
          }}
        />
      )}
    </div>
  )
}

function ActivityModal({
  activity,
  currency,
  onClose,
  onSave,
}: {
  activity: Activity
  currency: string
  onClose: () => void
  onSave: (patch: Partial<Activity>) => void
}) {
  const [a, setA] = useState<Activity>(activity)
  const set = <K extends keyof Activity>(k: K, v: Activity[K]) => setA((s) => ({ ...s, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title="Activity"
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(a)} />}
    >
      <div className="space-y-3">
        <Field label="What are you doing?">
          <Input autoFocus value={a.title} onChange={(e) => set('title', e.target.value)} placeholder="Visit Senso-ji Temple" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Time">
            <Input type="time" value={a.time} onChange={(e) => set('time', e.target.value)} />
          </Field>
          <Field label="Category">
            <Select value={a.category} onChange={(e) => set('category', e.target.value as ActivityCategory)}>
              {Object.entries(CATEGORY_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.emoji} {v.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Location">
          <Input value={a.location} onChange={(e) => set('location', e.target.value)} placeholder="Asakusa, Tokyo" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Cost (${currency})`}>
            <Input type="number" min={0} value={a.cost || ''} onChange={(e) => set('cost', Number(e.target.value) || 0)} />
          </Field>
          <Field label="Link (tickets, map…)">
            <Input value={a.url} onChange={(e) => set('url', e.target.value)} placeholder="https://..." />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea value={a.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
