import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Pencil, Trash2, Save, Plus, MapPin } from 'lucide-react'
import { useCurrentTrip } from '../hooks/useTrip'
import { useTrips } from '../store/useTrips'
import { Button, Card, Field, Input, Modal, Select, Textarea } from '../components/ui'
import { TripForm, type TripFormValues } from '../components/TripForm'
import { ShareCard } from '../components/Account'
import { datesBetween } from '../lib/utils'

export default function TripSettings() {
  const { tripId, trip } = useCurrentTrip()
  const updateTrip = useTrips((s) => s.updateTrip)
  const deleteTrip = useTrips((s) => s.deleteTrip)
  const addDestination = useTrips((s) => s.addDestination)
  const updateDestination = useTrips((s) => s.updateDestination)
  const deleteDestination = useTrips((s) => s.deleteDestination)
  const navigate = useNavigate()
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [notes, setNotes] = useState(trip?.notes || '')

  if (!trip) return null

  const handleEdit = (v: TripFormValues) => {
    // Warn if shrinking the date range would drop days that already have activities.
    if (v.startDate !== trip.startDate || v.endDate !== trip.endDate) {
      const keep = new Set(datesBetween(v.startDate, v.endDate))
      const lost = trip.days.filter((d) => d.activities.length > 0 && !keep.has(d.dateISO))
      if (lost.length > 0) {
        const ok = window.confirm(
          `These new dates drop ${lost.length} planned day${lost.length > 1 ? 's' : ''} ` +
            `(${lost.map((d) => d.dateISO).join(', ')}) and their activities. Continue?`,
        )
        if (!ok) return
      }
    }
    updateTrip(tripId, v)
    setEditOpen(false)
  }

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(trip, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${trip.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'trip'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDelete = () => {
    deleteTrip(tripId)
    navigate('/')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h2 className="text-xl font-bold text-slate-900">Settings</h2>

      <Card>
        <div className="flex items-center justify-between p-4">
          <div>
            <p className="font-semibold text-slate-800">Trip details</p>
            <p className="text-sm text-slate-500">Name, destination, dates, currency, budget, color</p>
          </div>
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil size={15} /> Edit
          </Button>
        </div>
      </Card>

      <ShareCard tripId={tripId} />

      {/* Destinations / route */}
      <Card>
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                <MapPin size={15} className="text-brand-700" /> Route &amp; destinations
              </p>
              <p className="text-sm text-slate-500">List each place in order — add layover cities too.</p>
            </div>
            <Button variant="secondary" onClick={() => addDestination(tripId, { arriveISO: trip.startDate, departISO: trip.startDate })}>
              <Plus size={15} /> Add place
            </Button>
          </div>

          {trip.destinations.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-sm text-slate-400">
              No places yet. Add stops like Barcelona (layover), Copenhagen, Tulum…
            </p>
          ) : (
            <div className="space-y-2">
              {trip.destinations.map((d) => (
                <div key={d.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <Field label="Place" className="col-span-2 sm:col-span-1">
                      <Input value={d.place} onChange={(e) => updateDestination(tripId, d.id, { place: e.target.value })} placeholder="Copenhagen" />
                    </Field>
                    <Field label="Type">
                      <Select value={d.kind} onChange={(e) => updateDestination(tripId, d.id, { kind: e.target.value as 'stop' | 'layover' })}>
                        <option value="stop">Stop</option>
                        <option value="layover">Layover</option>
                      </Select>
                    </Field>
                    <Field label="Arrive">
                      <Input type="date" value={d.arriveISO} onChange={(e) => updateDestination(tripId, d.id, { arriveISO: e.target.value })} />
                    </Field>
                    <Field label="Depart">
                      <Input type="date" value={d.departISO} onChange={(e) => updateDestination(tripId, d.id, { departISO: e.target.value })} />
                    </Field>
                  </div>
                  <div className="mt-1 flex justify-end">
                    <button
                      onClick={() => deleteDestination(tripId, d.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-500 hover:bg-red-50"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <div className="p-4">
          <p className="mb-1 font-semibold text-slate-800">Trip notes</p>
          <Field hint="General notes — visa info, emergency contacts, packing reminders…">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[120px]" />
          </Field>
          <div className="mt-2 flex justify-end">
            <Button onClick={() => updateTrip(tripId, { notes })}>
              <Save size={15} /> Save notes
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between p-4">
          <div>
            <p className="font-semibold text-slate-800">Export / backup</p>
            <p className="text-sm text-slate-500">Download this trip as a JSON file you can re-import later.</p>
          </div>
          <Button variant="secondary" onClick={handleExport}>
            <Download size={15} /> Export
          </Button>
        </div>
      </Card>

      <Card className="border-red-200">
        <div className="flex items-center justify-between p-4">
          <div>
            <p className="font-semibold text-red-700">Delete trip</p>
            <p className="text-sm text-slate-500">Permanently removes this trip and all its data.</p>
          </div>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={15} /> Delete
          </Button>
        </div>
      </Card>

      <TripForm
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEdit}
        initial={trip}
        title="Edit trip"
        submitLabel="Save changes"
      />

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this trip?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete forever
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          <strong>{trip.name}</strong> and everything in it (flights, stays, itinerary, places, links, budget) will be
          permanently deleted. This cannot be undone.
        </p>
        <p className="mt-2 text-sm text-slate-500">Tip: export a backup first if you might want it later.</p>
      </Modal>
    </div>
  )
}
