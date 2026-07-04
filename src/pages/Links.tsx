import { useState } from 'react'
import { LinkIcon, Plus, ExternalLink } from 'lucide-react'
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
} from '../components/ui'
import { lastOf } from '../lib/crud'
import { useDraftEditor } from '../hooks/useDraftEditor'
import type { LinkCategory, TripLink } from '../types'

const CAT: Record<LinkCategory, { label: string; emoji: string }> = {
  booking: { label: 'Booking', emoji: '🧾' },
  transport: { label: 'Transport', emoji: '🚕' },
  guide: { label: 'Guide', emoji: '🗺️' },
  document: { label: 'Document', emoji: '📄' },
  food: { label: 'Food', emoji: '🍴' },
  other: { label: 'Other', emoji: '🔗' },
}

export default function Links() {
  const { tripId, trip } = useCurrentTrip()
  const addLink = useTrips((s) => s.addLink)
  const updateLink = useTrips((s) => s.updateLink)
  const deleteLink = useTrips((s) => s.deleteLink)
  const editor = useDraftEditor<TripLink>({
    create: () => {
      addLink(tripId)
      return lastOf(tripId, (t) => t.links)
    },
    destroy: (id) => deleteLink(tripId, id),
  })

  if (!trip) return null

  const openNew = editor.openNew

  // group by category
  const groups = trip.links.reduce<Record<string, TripLink[]>>((acc, l) => {
    ;(acc[l.category] ||= []).push(l)
    return acc
  }, {})

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Important links" onAdd={openNew} />

      {trip.links.length === 0 ? (
        <EmptyState
          icon={<LinkIcon size={36} />}
          title="No links saved"
          subtitle="Keep booking confirmations, maps, transit passes and guides one tap away."
          action={
            <Button onClick={openNew}>
              <Plus size={16} /> Add link
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {Object.entries(groups).map(([cat, links]) => (
            <div key={cat}>
              <p className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {CAT[cat as LinkCategory]?.emoji} {CAT[cat as LinkCategory]?.label || cat}
              </p>
              <Card>
                <div className="divide-y divide-slate-100">
                  {links.map((l) => (
                    <div key={l.id} className="flex items-center gap-3 p-3">
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-2 text-brand-700 hover:underline"
                      >
                        <ExternalLink size={15} className="shrink-0 text-slate-400" />
                        <span className="truncate font-medium">{l.title || l.url}</span>
                      </a>
                      <EditDeleteButtons compact onEdit={() => editor.openEdit(l)} onDelete={() => deleteLink(tripId, l.id)} />
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}

      {editor.editing && (
        <LinkModal
          link={editor.editing}
          onClose={editor.cancel}
          onSave={(patch) => {
            updateLink(tripId, editor.editing!.id, patch)
            editor.done()
          }}
        />
      )}
    </div>
  )
}

function LinkModal({
  link,
  onClose,
  onSave,
}: {
  link: TripLink
  onClose: () => void
  onSave: (patch: Partial<TripLink>) => void
}) {
  const [l, setL] = useState<TripLink>(link)
  const set = <K extends keyof TripLink>(k: K, v: TripLink[K]) => setL((s) => ({ ...s, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title="Link"
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(l)} />}
    >
      <div className="space-y-3">
        <Field label="Title">
          <Input autoFocus value={l.title} onChange={(e) => set('title', e.target.value)} placeholder="Hotel booking confirmation" />
        </Field>
        <Field label="URL">
          <Input value={l.url} onChange={(e) => set('url', e.target.value)} placeholder="https://..." />
        </Field>
        <Field label="Category">
          <Select value={l.category} onChange={(e) => set('category', e.target.value as LinkCategory)}>
            {Object.entries(CAT).map(([k, v]) => (
              <option key={k} value={k}>
                {v.emoji} {v.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Modal>
  )
}
