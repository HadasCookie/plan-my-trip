import { useState } from 'react'
import {
  Plane,
  TrainFront,
  Bus,
  Car,
  Ship,
  Route,
  Plus,
  ExternalLink,
  Ticket,
  ArrowRight,
  Check,
  CircleAlert,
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
  Select,
  Textarea,
} from '../components/ui'
import { lastOf } from '../lib/crud'
import { useDraftEditor } from '../hooks/useDraftEditor'
import { cn, formatDateTime, formatMoney } from '../lib/utils'
import type { Transport, TransportMode } from '../types'

const MODE: Record<TransportMode, { label: string; Icon: typeof Plane; cls: string }> = {
  flight: { label: 'Domestic flight', Icon: Plane, cls: 'bg-sky-100 text-sky-700' },
  train: { label: 'Train', Icon: TrainFront, cls: 'bg-emerald-100 text-emerald-700' },
  bus: { label: 'Bus', Icon: Bus, cls: 'bg-amber-100 text-amber-700' },
  car: { label: 'Car rental', Icon: Car, cls: 'bg-indigo-100 text-indigo-700' },
  boat: { label: 'Boat', Icon: Ship, cls: 'bg-cyan-100 text-cyan-700' },
  ferry: { label: 'Ferry', Icon: Ship, cls: 'bg-teal-100 text-teal-700' },
  taxi: { label: 'Taxi / Transfer', Icon: Car, cls: 'bg-slate-200 text-slate-700' },
  other: { label: 'Other', Icon: Route, cls: 'bg-slate-100 text-slate-600' },
}

const isRental = (m: TransportMode) => m === 'car'

export default function Transport() {
  const { tripId, trip } = useCurrentTrip()
  const addTransport = useTrips((s) => s.addTransport)
  const updateTransport = useTrips((s) => s.updateTransport)
  const deleteTransport = useTrips((s) => s.deleteTransport)
  const editor = useDraftEditor<Transport>({
    create: () => {
      addTransport(tripId)
      return lastOf(tripId, (t) => t.transports)
    },
    destroy: (id) => deleteTransport(tripId, id),
  })

  if (!trip) return null

  const list = [...trip.transports].sort((a, b) => (a.departISO || '~').localeCompare(b.departISO || '~'))
  const toBook = trip.transports.filter((t) => !t.booked).length

  const openNew = editor.openNew

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Transport" onAdd={openNew} addLabel="Add transport" />
      <p className="-mt-2 text-sm text-slate-500">
        In-country trains, car rentals, boats and domestic flights (e.g. Lima → Cusco).
      </p>

      {toBook > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <CircleAlert size={16} className="text-amber-600" />
          {toBook} item{toBook > 1 ? 's' : ''} still need{toBook > 1 ? '' : 's'} booking.
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState
          icon={<Route size={36} />}
          title="No transport yet"
          subtitle="Add trains, car rentals, boats or domestic flights you'll take between places."
          action={
            <Button onClick={openNew}>
              <Plus size={16} /> Add transport
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((tr) => {
            const m = MODE[tr.mode] || MODE.other
            const rental = isRental(tr.mode)
            return (
              <Card key={tr.id} className={cn(!tr.booked && 'border-l-4 border-l-amber-400')}>
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', m.cls)}>
                        <m.Icon size={13} /> {m.label}
                      </span>
                      <button
                        onClick={() => updateTransport(tripId, tr.id, { booked: !tr.booked })}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-colors',
                          tr.booked
                            ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                            : 'bg-amber-100 text-amber-800 hover:bg-amber-200',
                        )}
                      >
                        {tr.booked ? <Check size={12} /> : <CircleAlert size={12} />}
                        {tr.booked ? 'Booked' : 'To book'}
                      </button>
                    </div>

                    <p className="mt-1.5 flex items-center gap-1.5 text-lg font-bold text-slate-900">
                      {tr.from || (rental ? 'Pick-up ?' : 'From ?')}
                      <ArrowRight size={15} className="text-slate-300" />
                      {tr.to || (rental ? 'Drop-off ?' : 'To ?')}
                    </p>
                    {tr.label && <p className="text-sm text-slate-500">{tr.label}</p>}

                    <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                      {tr.departISO && (
                        <span>
                          {rental ? 'Pick-up' : 'Depart'}: {formatDateTime(tr.departISO)}
                        </span>
                      )}
                      {tr.arriveISO && (
                        <span>
                          {rental ? 'Drop-off' : 'Arrive'}: {formatDateTime(tr.arriveISO)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      {tr.provider && <span>{tr.provider}</span>}
                      {tr.reference && (
                        <span className="inline-flex items-center gap-1">
                          <Ticket size={12} /> {tr.reference}
                        </span>
                      )}
                      {tr.cost > 0 && <span>{formatMoney(tr.cost, trip.currency)}</span>}
                      {tr.url && (
                        <a href={tr.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                          <ExternalLink size={12} /> Booking
                        </a>
                      )}
                    </div>
                    {tr.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{tr.notes}</p>}
                  </div>
                  <EditDeleteButtons onEdit={() => editor.openEdit(tr)} onDelete={() => deleteTransport(tripId, tr.id)} />
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {editor.editing && (
        <TransportModal
          transport={editor.editing}
          currency={trip.currency}
          onClose={editor.cancel}
          onSave={(patch) => {
            updateTransport(tripId, editor.editing!.id, patch)
            editor.done()
          }}
        />
      )}
    </div>
  )
}

function TransportModal({
  transport,
  currency,
  onClose,
  onSave,
}: {
  transport: Transport
  currency: string
  onClose: () => void
  onSave: (patch: Partial<Transport>) => void
}) {
  const [tr, setTr] = useState<Transport>(transport)
  const set = <K extends keyof Transport>(k: K, v: Transport[K]) => setTr((s) => ({ ...s, [k]: v }))
  const rental = isRental(tr.mode)

  return (
    <Modal
      open
      onClose={onClose}
      title="Transport"
      wide
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(tr)} />}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type">
          <Select value={tr.mode} onChange={(e) => set('mode', e.target.value as TransportMode)}>
            {Object.entries(MODE).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Label (optional)">
          <Input value={tr.label} onChange={(e) => set('label', e.target.value)} placeholder="Lima → Cusco" />
        </Field>
        <Field label={rental ? 'Pick-up location' : 'From'}>
          <Input value={tr.from} onChange={(e) => set('from', e.target.value)} placeholder={rental ? 'Cancún airport' : 'Lima'} />
        </Field>
        <Field label={rental ? 'Drop-off location' : 'To'}>
          <Input value={tr.to} onChange={(e) => set('to', e.target.value)} placeholder={rental ? 'Tulum' : 'Cusco'} />
        </Field>
        <Field label={rental ? 'Pick-up time' : 'Departs'}>
          <Input type="datetime-local" value={tr.departISO} onChange={(e) => set('departISO', e.target.value)} />
        </Field>
        <Field label={rental ? 'Drop-off time' : 'Arrives'}>
          <Input type="datetime-local" value={tr.arriveISO} onChange={(e) => set('arriveISO', e.target.value)} />
        </Field>
        <Field label="Provider / company">
          <Input value={tr.provider} onChange={(e) => set('provider', e.target.value)} placeholder="PeruRail / Hertz / LATAM" />
        </Field>
        <Field label="Booking reference">
          <Input value={tr.reference} onChange={(e) => set('reference', e.target.value)} />
        </Field>
        <Field label={`Cost (${currency})`}>
          <Input type="number" min={0} value={tr.cost || ''} onChange={(e) => set('cost', Number(e.target.value) || 0)} />
        </Field>
        <Field label="Booking URL">
          <Input value={tr.url} onChange={(e) => set('url', e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea value={tr.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <label className="col-span-2 flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={tr.booked}
            onChange={(e) => set('booked', e.target.checked)}
            className="h-4 w-4 cursor-pointer accent-brand-600"
          />
          <span className="font-medium text-slate-700">Already booked</span>
          <span className="text-slate-400">— untick to flag it as still needing booking</span>
        </label>
      </div>
    </Modal>
  )
}
