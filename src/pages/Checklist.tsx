import { useState } from 'react'
import {
  ListChecks,
  Plus,
  Pencil,
  Trash2,
  TriangleAlert,
  CalendarClock,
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
import { cn, daysUntil, formatDate } from '../lib/utils'
import type { ChecklistCategory, ChecklistItem } from '../types'

const CAT: Record<ChecklistCategory, { label: string; emoji: string }> = {
  warning: { label: 'Warning / rule', emoji: '⚠️' },
  urgent: { label: 'Urgent', emoji: '🚨' },
  booking: { label: 'To book', emoji: '🧾' },
  decision: { label: 'Decision', emoji: '🤔' },
  packing: { label: 'Packing', emoji: '🎒' },
  health: { label: 'Health', emoji: '💊' },
  document: { label: 'Document', emoji: '📄' },
  general: { label: 'General', emoji: '✅' },
}

// Fall back gracefully for any category not in the map (e.g. imported data).
const catMeta = (c: string) => CAT[c as ChecklistCategory] || CAT.general

export default function Checklist() {
  const { tripId, trip } = useCurrentTrip()
  const addChecklistItem = useTrips((s) => s.addChecklistItem)
  const updateChecklistItem = useTrips((s) => s.updateChecklistItem)
  const deleteChecklistItem = useTrips((s) => s.deleteChecklistItem)
  const editor = useDraftEditor<ChecklistItem>({
    create: () => {
      addChecklistItem(tripId, { category: 'booking' })
      return lastOf(tripId, (t) => t.checklist)
    },
    destroy: (id) => deleteChecklistItem(tripId, id),
  })

  if (!trip) return null

  const warnings = trip.checklist.filter((c) => c.category === 'warning')
  const tasks = trip.checklist.filter((c) => c.category !== 'warning')

  // open tasks first, sorted by due date (undated last); done tasks at the bottom
  const sortedTasks = [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    const da = a.dueISO || '9999'
    const db = b.dueISO || '9999'
    return da.localeCompare(db)
  })

  const openNew = editor.openNew

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Checklist" onAdd={() => openNew()} addLabel="Add item" />

      {trip.checklist.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={36} />}
          title="Nothing to track yet"
          subtitle="Add bookings to make (with deadlines), open decisions, packing items, and trip rules to remember."
          action={
            <Button onClick={() => openNew()}>
              <Plus size={16} /> Add item
            </Button>
          }
        />
      ) : (
        <>
          {/* Warnings / rules as alerts */}
          {warnings.length > 0 && (
            <div className="space-y-2">
              {warnings.map((w) => (
                <div key={w.id} className="group flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <TriangleAlert size={17} className="mt-0.5 shrink-0 text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-amber-900">{w.title}</p>
                    {w.notes && <p className="mt-0.5 whitespace-pre-wrap text-sm text-amber-800/80">{w.notes}</p>}
                  </div>
                  <div className="flex shrink-0 gap-0.5 opacity-0 transition group-hover:opacity-100">
                    <button onClick={() => editor.openEdit(w)} className="rounded-lg p-1.5 text-amber-500 hover:bg-amber-100">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => deleteChecklistItem(tripId, w.id)} className="rounded-lg p-1.5 text-amber-500 hover:bg-amber-100">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tasks */}
          {sortedTasks.length > 0 && (
            <Card>
              <div className="divide-y divide-slate-100">
                {sortedTasks.map((c) => {
                  const due = c.dueISO ? daysUntil(c.dueISO) : null
                  const overdue = due !== null && due < 0 && !c.done
                  const soon = due !== null && due >= 0 && due <= 14 && !c.done
                  return (
                    <div key={c.id} className="flex items-start gap-3 p-3">
                      <input
                        type="checkbox"
                        checked={c.done}
                        onChange={(e) => updateChecklistItem(tripId, c.id, { done: e.target.checked })}
                        className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-brand-600"
                      />
                      <div className="min-w-0 flex-1">
                        <p className={cn('font-medium text-slate-800', c.done && 'text-slate-400 line-through')}>
                          <span className="mr-1">{catMeta(c.category).emoji}</span>
                          {c.title || 'Untitled'}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs">
                          <span className="text-slate-400">{catMeta(c.category).label}</span>
                          {c.dueISO && (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1',
                                overdue ? 'font-semibold text-red-600' : soon ? 'font-medium text-amber-600' : 'text-slate-400',
                              )}
                            >
                              <CalendarClock size={12} />
                              {overdue
                                ? `${Math.abs(due!)}d overdue`
                                : due === 0
                                  ? 'due today'
                                  : `due ${formatDate(c.dueISO, 'MMM d')}${due !== null && due <= 60 ? ` · ${due}d` : ''}`}
                            </span>
                          )}
                        </div>
                        {c.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-500">{c.notes}</p>}
                      </div>
                      <EditDeleteButtons compact onEdit={() => editor.openEdit(c)} onDelete={() => deleteChecklistItem(tripId, c.id)} />
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
        </>
      )}

      {editor.editing && (
        <ChecklistModal
          item={editor.editing}
          onClose={editor.cancel}
          onSave={(patch) => {
            updateChecklistItem(tripId, editor.editing!.id, patch)
            editor.done()
          }}
        />
      )}
    </div>
  )
}

function ChecklistModal({
  item,
  onClose,
  onSave,
}: {
  item: ChecklistItem
  onClose: () => void
  onSave: (patch: Partial<ChecklistItem>) => void
}) {
  const [c, setC] = useState<ChecklistItem>(item)
  const set = <K extends keyof ChecklistItem>(k: K, v: ChecklistItem[K]) => setC((s) => ({ ...s, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title="Checklist item"
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(c)} />}
    >
      <div className="space-y-3">
        <Field label="What is it?">
          <Input autoFocus value={c.title} onChange={(e) => set('title', e.target.value)} placeholder="Book Machu Picchu entry ticket" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <Select value={c.category} onChange={(e) => set('category', e.target.value as ChecklistCategory)}>
              {Object.entries(CAT).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.emoji} {v.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Due date (optional)" hint="Skip for warnings">
            <Input type="date" value={c.dueISO} onChange={(e) => set('dueISO', e.target.value)} />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea value={c.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
