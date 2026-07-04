import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BedDouble, Plus, MapPin, ExternalLink, Ticket } from 'lucide-react'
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
import { lastOf } from '../lib/crud'
import { useDraftEditor } from '../hooks/useDraftEditor'
import { formatDate, formatMoney } from '../lib/utils'
import type { Accommodation } from '../types'

export default function Stays() {
  const { tripId, trip } = useCurrentTrip()
  const addStay = useTrips((s) => s.addStay)
  const updateStay = useTrips((s) => s.updateStay)
  const deleteStay = useTrips((s) => s.deleteStay)
  const location = useLocation()
  const navigate = useNavigate()
  const editor = useDraftEditor<Accommodation>({
    create: () => {
      addStay(tripId, { checkInISO: trip?.startDate || '', checkOutISO: trip?.endDate || '' })
      return lastOf(tripId, (t) => t.accommodations)
    },
    destroy: (id) => deleteStay(tripId, id),
  })

  // Handle a prefilled stay handed over from a long-layover flight ("Add a hotel for this layover").
  useEffect(() => {
    const prefill = (location.state as { prefillStay?: Partial<Accommodation> } | null)?.prefillStay
    if (prefill && trip) {
      addStay(tripId, prefill)
      const fresh = lastOf(tripId, (t) => t.accommodations)
      if (fresh) editor.adopt(fresh)
      navigate(location.pathname, { replace: true, state: null }) // clear so it doesn't re-fire
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state])

  if (!trip) return null

  const stays = [...trip.accommodations].sort((a, b) => (a.checkInISO || '').localeCompare(b.checkInISO || ''))

  const openNew = editor.openNew

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Stays" onAdd={openNew} />

      {stays.length === 0 ? (
        <EmptyState
          icon={<BedDouble size={36} />}
          title="No accommodations yet"
          subtitle="Add hotels, hostels or rentals with check-in and check-out dates."
          action={
            <Button onClick={openNew}>
              <Plus size={16} /> Add stay
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {stays.map((s) => (
            <Card key={s.id}>
              <div className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-bold text-slate-900">{s.name || 'Unnamed stay'}</p>
                  {s.address && (
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                      <MapPin size={14} className="text-slate-400" /> {s.address}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    {s.checkInISO && <span>Check-in: {formatDate(s.checkInISO, 'EEE, MMM d')}</span>}
                    {s.checkOutISO && <span>Check-out: {formatDate(s.checkOutISO, 'EEE, MMM d')}</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                    {s.confirmation && (
                      <span className="inline-flex items-center gap-1">
                        <Ticket size={12} /> {s.confirmation}
                      </span>
                    )}
                    {s.cost > 0 && <span>{formatMoney(s.cost, trip.currency)}</span>}
                    {s.url && (
                      <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                        <ExternalLink size={12} /> Booking
                      </a>
                    )}
                  </div>
                  {s.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">{s.notes}</p>}
                </div>
                <EditDeleteButtons onEdit={() => editor.openEdit(s)} onDelete={() => deleteStay(tripId, s.id)} />
              </div>
            </Card>
          ))}
        </div>
      )}

      {editor.editing && (
        <StayModal
          stay={editor.editing}
          currency={trip.currency}
          onClose={editor.cancel}
          onSave={(patch) => {
            updateStay(tripId, editor.editing!.id, patch)
            editor.done()
          }}
        />
      )}
    </div>
  )
}

function StayModal({
  stay,
  currency,
  onClose,
  onSave,
}: {
  stay: Accommodation
  currency: string
  onClose: () => void
  onSave: (patch: Partial<Accommodation>) => void
}) {
  const [s, setS] = useState<Accommodation>(stay)
  const set = <K extends keyof Accommodation>(k: K, v: Accommodation[K]) => setS((p) => ({ ...p, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title="Stay details"
      wide
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(s)} />}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name" className="col-span-2">
          <Input value={s.name} onChange={(e) => set('name', e.target.value)} placeholder="Park Hyatt Tokyo" />
        </Field>
        <Field label="Address" className="col-span-2">
          <Input value={s.address} onChange={(e) => set('address', e.target.value)} />
        </Field>
        <Field label="Check-in">
          <Input type="date" value={s.checkInISO} onChange={(e) => set('checkInISO', e.target.value)} />
        </Field>
        <Field label="Check-out">
          <Input type="date" value={s.checkOutISO} onChange={(e) => set('checkOutISO', e.target.value)} />
        </Field>
        <Field label="Confirmation #">
          <Input value={s.confirmation} onChange={(e) => set('confirmation', e.target.value)} />
        </Field>
        <Field label={`Cost (${currency})`}>
          <Input type="number" min={0} value={s.cost || ''} onChange={(e) => set('cost', Number(e.target.value) || 0)} />
        </Field>
        <Field label="Booking URL" className="col-span-2">
          <Input value={s.url} onChange={(e) => set('url', e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="Notes" className="col-span-2">
          <Textarea value={s.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
