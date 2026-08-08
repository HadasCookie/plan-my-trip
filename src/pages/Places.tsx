import { useState } from 'react'
import { MapPin, Plus, ExternalLink, Check } from 'lucide-react'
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
import { cn } from '../lib/utils'
import type { Place, PlaceCategory } from '../types'

const CAT: Record<PlaceCategory, { label: string; emoji: string }> = {
  landmark: { label: 'Landmark', emoji: '🏛️' },
  restaurant: { label: 'Restaurant', emoji: '🍽️' },
  museum: { label: 'Museum', emoji: '🖼️' },
  nature: { label: 'Nature', emoji: '🌲' },
  shopping: { label: 'Shopping', emoji: '🛍️' },
  nightlife: { label: 'Nightlife', emoji: '🍸' },
  other: { label: 'Other', emoji: '📍' },
}

export default function Places() {
  const { tripId, trip } = useCurrentTrip()
  const addPlace = useTrips((s) => s.addPlace)
  const updatePlace = useTrips((s) => s.updatePlace)
  const deletePlace = useTrips((s) => s.deletePlace)
  const editor = useDraftEditor<Place>({
    create: () => {
      addPlace(tripId)
      return lastOf(tripId, (t) => t.places)
    },
    destroy: (id) => deletePlace(tripId, id),
  })

  if (!trip) return null

  const openNew = editor.openNew

  const visitedCount = trip.places.filter((p) => p.visited).length

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Places to visit" onAdd={openNew} />
      {trip.places.length > 0 && (
        <p className="text-sm text-slate-500">
          {visitedCount} of {trip.places.length} visited
        </p>
      )}

      {trip.places.length === 0 ? (
        <EmptyState
          icon={<MapPin size={36} />}
          title="No places saved"
          subtitle="Build a wishlist of landmarks, restaurants and spots you want to see."
          action={
            <Button onClick={openNew}>
              <Plus size={16} /> Add place
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {trip.places.map((p) => (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-2 p-4">
                <div className="min-w-0 flex-1">
                  <span className="text-xs text-slate-400">
                    {(CAT[p.category] || CAT.other).emoji} {(CAT[p.category] || CAT.other).label}
                  </span>
                  <p className={cn('font-semibold text-slate-900', p.visited && 'line-through opacity-60')}>
                    {p.name || 'Unnamed place'}
                  </p>
                  {p.notes && <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-500">{p.notes}</p>}
                  <div className="mt-2 flex items-center gap-3">
                    {p.mapUrl && (
                      <a href={p.mapUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline">
                        <ExternalLink size={12} /> Map
                      </a>
                    )}
                    <button
                      onClick={() => updatePlace(tripId, p.id, { visited: !p.visited })}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                        p.visited ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                      )}
                    >
                      <Check size={12} /> {p.visited ? 'Visited' : 'Mark visited'}
                    </button>
                  </div>
                </div>
                <EditDeleteButtons compact onEdit={() => editor.openEdit(p)} onDelete={() => deletePlace(tripId, p.id)} className="flex-col" />
              </div>
            </Card>
          ))}
        </div>
      )}

      {editor.editing && (
        <PlaceModal
          place={editor.editing}
          onClose={editor.cancel}
          onSave={(patch) => {
            updatePlace(tripId, editor.editing!.id, patch)
            editor.done()
          }}
        />
      )}
    </div>
  )
}

function PlaceModal({
  place,
  onClose,
  onSave,
}: {
  place: Place
  onClose: () => void
  onSave: (patch: Partial<Place>) => void
}) {
  const [p, setP] = useState<Place>(place)
  const set = <K extends keyof Place>(k: K, v: Place[K]) => setP((s) => ({ ...s, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title="Place"
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(p)} />}
    >
      <div className="space-y-3">
        <Field label="Name">
          <Input autoFocus value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="Fushimi Inari Shrine" />
        </Field>
        <Field label="Category">
          <Select value={p.category} onChange={(e) => set('category', e.target.value as PlaceCategory)}>
            {Object.entries(CAT).map(([k, v]) => (
              <option key={k} value={k}>
                {v.emoji} {v.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Map / website URL">
          <Input value={p.mapUrl} onChange={(e) => set('mapUrl', e.target.value)} placeholder="https://maps.google.com/..." />
        </Field>
        <Field label="Notes">
          <Textarea value={p.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Best at sunrise, free entry" />
        </Field>
      </div>
    </Modal>
  )
}
