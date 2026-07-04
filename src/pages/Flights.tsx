import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plane,
  Plus,
  Trash2,
  Ticket,
  ArrowRight,
  Hourglass,
  BedDouble,
  PlaneTakeoff,
  PlaneLanding,
} from 'lucide-react'
import { useCurrentTrip } from '../hooks/useTrip'
import { useTrips } from '../store/useTrips'
import {
  Button,
  Card,
  EditDeleteButtons,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHead,
  SaveCancelFooter,
  Textarea,
} from '../components/ui'
import { cn, formatDateTime, formatDuration, formatMoney } from '../lib/utils'
import { lastOf } from '../lib/crud'
import { useDraftEditor } from '../hooks/useDraftEditor'
import { airportLayover, airportMinutesBetween } from '../lib/airports'
import type { Flight, FlightSegment } from '../types'

export default function Flights() {
  const { tripId, trip } = useCurrentTrip()
  const addFlight = useTrips((s) => s.addFlight)
  const updateFlight = useTrips((s) => s.updateFlight)
  const deleteFlight = useTrips((s) => s.deleteFlight)
  const navigate = useNavigate()
  const editor = useDraftEditor<Flight>({
    create: () => {
      addFlight(tripId)
      return lastOf(tripId, (t) => t.flights)
    },
    destroy: (id) => deleteFlight(tripId, id),
  })

  if (!trip) return null

  // sort journeys by their first segment's departure
  const flights = [...trip.flights].sort((a, b) => {
    const da = a.segments[0]?.departISO || ''
    const db = b.segments[0]?.departISO || ''
    return da.localeCompare(db)
  })

  const openNew = editor.openNew

  const addLayoverHotel = (city: string, fromISO: string, toISO: string) => {
    navigate(`/trip/${tripId}/stays`, {
      state: {
        prefillStay: {
          name: city ? `Layover — ${city}` : 'Layover stay',
          address: city,
          checkInISO: fromISO.slice(0, 10),
          checkOutISO: toISO.slice(0, 10),
        },
      },
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Flights" onAdd={openNew} addLabel="Add flight" />

      {flights.length === 0 ? (
        <EmptyState
          icon={<Plane size={36} />}
          title="No flights yet"
          subtitle="Add your outbound and return journeys — including any connecting flights."
          action={
            <Button onClick={openNew}>
              <Plus size={16} /> Add flight
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {flights.map((f) => (
            <FlightCard
              key={f.id}
              flight={f}
              currency={trip.currency}
              onEdit={() => editor.openEdit(f)}
              onDelete={() => deleteFlight(tripId, f.id)}
              onAddLayoverHotel={addLayoverHotel}
            />
          ))}
        </div>
      )}

      {editor.editing && (
        <FlightModal
          flight={editor.editing}
          currency={trip.currency}
          onClose={editor.cancel}
          onSave={(patch) => {
            updateFlight(tripId, editor.editing!.id, patch)
            editor.done()
          }}
        />
      )}
    </div>
  )
}

function routeSummary(segments: FlightSegment[]): { from: string; to: string; via: string[] } {
  const from = segments[0]?.fromAirport || '?'
  const to = segments[segments.length - 1]?.toAirport || '?'
  const via = segments.slice(0, -1).map((s) => s.toAirport).filter(Boolean)
  return { from, to, via }
}

function FlightCard({
  flight,
  currency,
  onEdit,
  onDelete,
  onAddLayoverHotel,
}: {
  flight: Flight
  currency: string
  onEdit: () => void
  onDelete: () => void
  onAddLayoverHotel: (city: string, fromISO: string, toISO: string) => void
}) {
  const { from, to, via } = routeSummary(flight.segments)
  const first = flight.segments[0]
  const last = flight.segments[flight.segments.length - 1]
  const total = first && last ? airportMinutesBetween(first.departISO, first.fromAirport, last.arriveISO, last.toAirport) : null

  return (
    <Card>
      {/* Journey header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {flight.label && (
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                {flight.label}
              </span>
            )}
            {flight.segments.length > 1 && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                {flight.segments.length - 1} stop{flight.segments.length > 2 ? 's' : ''}
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-slate-900">
            {from} <ArrowRight size={16} className="text-slate-300" /> {to}
          </p>
          <div className="mt-0.5 flex flex-wrap gap-x-4 text-xs text-slate-400">
            {via.length > 0 && <span>via {via.join(', ')}</span>}
            {total && total.minutes > 0 && (
              <span title={total.exact ? 'timezone-adjusted' : 'add airport codes for exact duration'}>
                Total {total.exact ? '' : '~'}{formatDuration(total.minutes)}
              </span>
            )}
            {flight.confirmation && (
              <span className="inline-flex items-center gap-1">
                <Ticket size={12} /> {flight.confirmation}
              </span>
            )}
            {flight.cost > 0 && <span>{formatMoney(flight.cost, currency)}</span>}
          </div>
        </div>
        <EditDeleteButtons onEdit={onEdit} onDelete={onDelete} />
      </div>

      {/* Segments + layovers */}
      <div className="p-4">
        {flight.segments.map((seg, i) => {
          const next = flight.segments[i + 1]
          const lay = next ? airportLayover(seg.arriveISO, seg.toAirport, next.departISO, next.fromAirport) : null
          const seg_ = airportMinutesBetween(seg.departISO, seg.fromAirport, seg.arriveISO, seg.toAirport)
          return (
            <div key={seg.id}>
              {/* one segment */}
              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <PlaneTakeoff size={15} className="text-slate-400" />
                  <div className="my-1 w-px flex-1 bg-slate-200" />
                  <PlaneLanding size={15} className="text-slate-400" />
                </div>
                <div className="flex-1 pb-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{seg.fromAirport || 'From ?'}</span>
                    <span className="text-sm text-slate-500">{seg.departISO ? formatDateTime(seg.departISO) : '—'}</span>
                  </div>
                  <p className="my-0.5 text-xs text-slate-400">
                    {[seg.airline, seg.flightNo].filter(Boolean).join(' ') || 'Flight'}
                    {seg_ && seg_.minutes > 0 ? ` · ${seg_.exact ? '' : '~'}${formatDuration(seg_.minutes)}` : ''}
                    {seg.seat ? ` · Seat ${seg.seat}` : ''}
                    {seg.terminal ? ` · T${seg.terminal}` : ''}
                    {seg.gate ? ` · Gate ${seg.gate}` : ''}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{seg.toAirport || 'To ?'}</span>
                    <span className="text-sm text-slate-500">{seg.arriveISO ? formatDateTime(seg.arriveISO) : '—'}</span>
                  </div>
                </div>
              </div>

              {/* layover before the next segment */}
              {next && (
                <div
                  className={cn(
                    'my-2 ml-7 rounded-lg border px-3 py-2',
                    lay?.overnight
                      ? 'border-amber-200 bg-amber-50'
                      : 'border-slate-200 bg-slate-50',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-x-2 text-sm">
                    <Hourglass size={14} className={lay?.overnight ? 'text-amber-600' : 'text-slate-400'} />
                    <span className="font-medium text-slate-700">
                      {lay ? `${lay.label} layover` : 'Layover'} in {seg.toAirport || 'connection'}
                    </span>
                    {lay?.overnight && (
                      <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        long stop — consider a hotel
                      </span>
                    )}
                  </div>
                  {lay?.overnight && (
                    <button
                      onClick={() => onAddLayoverHotel(seg.toAirport, seg.arriveISO, next.departISO)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100"
                    >
                      <BedDouble size={13} /> Add a hotel for this layover
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {flight.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{flight.notes}</p>}
      </div>
    </Card>
  )
}

function FlightModal({
  flight,
  currency,
  onClose,
  onSave,
}: {
  flight: Flight
  currency: string
  onClose: () => void
  onSave: (patch: Partial<Flight>) => void
}) {
  const [f, setF] = useState<Flight>(flight)
  const set = <K extends keyof Flight>(k: K, v: Flight[K]) => setF((s) => ({ ...s, [k]: v }))

  const setSeg = (id: string, patch: Partial<FlightSegment>) =>
    setF((s) => ({ ...s, segments: s.segments.map((sg) => (sg.id === id ? { ...sg, ...patch } : sg)) }))

  const addSeg = () =>
    setF((s) => {
      const lastTo = s.segments[s.segments.length - 1]?.toAirport || ''
      return {
        ...s,
        segments: [
          ...s.segments,
          {
            id: Math.random().toString(36).slice(2, 10),
            airline: '',
            flightNo: '',
            fromAirport: lastTo, // pre-fill connection from previous arrival
            toAirport: '',
            departISO: '',
            arriveISO: '',
            terminal: '',
            gate: '',
            seat: '',
          },
        ],
      }
    })

  const removeSeg = (id: string) =>
    setF((s) => ({ ...s, segments: s.segments.length > 1 ? s.segments.filter((sg) => sg.id !== id) : s.segments }))

  return (
    <Modal
      open
      onClose={onClose}
      title="Flight journey"
      wide
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(f)} />}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Label">
            <Input value={f.label} onChange={(e) => set('label', e.target.value)} placeholder="Outbound" />
          </Field>
          <Field label="Confirmation #">
            <Input value={f.confirmation} onChange={(e) => set('confirmation', e.target.value)} />
          </Field>
        </div>

        {/* Segments */}
        <div className="space-y-3">
          {f.segments.map((seg, i) => (
            <div key={seg.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {f.segments.length > 1 ? `Segment ${i + 1}` : 'Flight'}
                </span>
                {f.segments.length > 1 && (
                  <button
                    onClick={() => removeSeg(seg.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-500 hover:bg-red-50"
                  >
                    <Trash2 size={12} /> Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="From (airport)">
                  <Input value={seg.fromAirport} onChange={(e) => setSeg(seg.id, { fromAirport: e.target.value })} placeholder="TLV — Ben Gurion" />
                </Field>
                <Field label="To (airport)">
                  <Input value={seg.toAirport} onChange={(e) => setSeg(seg.id, { toAirport: e.target.value })} placeholder="BCN — Barcelona" />
                </Field>
                <Field label="Airline">
                  <Input value={seg.airline} onChange={(e) => setSeg(seg.id, { airline: e.target.value })} />
                </Field>
                <Field label="Flight no.">
                  <Input value={seg.flightNo} onChange={(e) => setSeg(seg.id, { flightNo: e.target.value })} />
                </Field>
                <Field label="Departs">
                  <Input type="datetime-local" value={seg.departISO} onChange={(e) => setSeg(seg.id, { departISO: e.target.value })} />
                </Field>
                <Field label="Arrives">
                  <Input type="datetime-local" value={seg.arriveISO} onChange={(e) => setSeg(seg.id, { arriveISO: e.target.value })} />
                </Field>
                <Field label="Seat">
                  <Input value={seg.seat} onChange={(e) => setSeg(seg.id, { seat: e.target.value })} placeholder="32A" />
                </Field>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="Terminal">
                    <Input value={seg.terminal} onChange={(e) => setSeg(seg.id, { terminal: e.target.value })} />
                  </Field>
                  <Field label="Gate">
                    <Input value={seg.gate} onChange={(e) => setSeg(seg.id, { gate: e.target.value })} />
                  </Field>
                </div>
              </div>

              {/* live layover hint between this and next segment */}
              {f.segments[i + 1] &&
                (() => {
                  const lay = airportLayover(seg.arriveISO, seg.toAirport, f.segments[i + 1].departISO, f.segments[i + 1].fromAirport)
                  return lay ? (
                    <p className={cn('mt-2 text-xs', lay.overnight ? 'text-amber-600' : 'text-slate-400')}>
                      <Hourglass size={11} className="mr-1 inline" />
                      {lay.label} layover in {seg.toAirport || 'connection'}
                      {lay.overnight ? ' · long stop, you may want a hotel' : ''}
                    </p>
                  ) : null
                })()}
            </div>
          ))}

          <button
            onClick={addSeg}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-sm font-medium text-slate-500 hover:border-brand-400 hover:text-brand-700"
          >
            <Plus size={15} /> Add connecting flight
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <Field label={`Total cost (${currency})`}>
            <Input type="number" min={0} value={f.cost || ''} onChange={(e) => set('cost', Number(e.target.value) || 0)} />
          </Field>
          <Field label="Notes">
            <Textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}

