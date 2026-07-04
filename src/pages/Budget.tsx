import { useState } from 'react'
import { Wallet, Plus, TrendingUp } from 'lucide-react'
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
  SaveCancelFooter,
  Select,
} from '../components/ui'
import { lastOf } from '../lib/crud'
import { useDraftEditor } from '../hooks/useDraftEditor'
import { cn, formatDate, formatMoney } from '../lib/utils'
import type { Expense, ExpenseCategory } from '../types'

const CAT: Record<ExpenseCategory, { label: string; color: string }> = {
  flights: { label: 'Flights', color: 'bg-sky-500' },
  lodging: { label: 'Lodging', color: 'bg-violet-500' },
  food: { label: 'Food', color: 'bg-orange-500' },
  transport: { label: 'Transport', color: 'bg-slate-500' },
  activities: { label: 'Activities', color: 'bg-emerald-500' },
  shopping: { label: 'Shopping', color: 'bg-pink-500' },
  other: { label: 'Other', color: 'bg-amber-500' },
}

export default function Budget() {
  const { tripId, trip } = useCurrentTrip()
  const addExpense = useTrips((s) => s.addExpense)
  const updateExpense = useTrips((s) => s.updateExpense)
  const deleteExpense = useTrips((s) => s.deleteExpense)
  const updateTrip = useTrips((s) => s.updateTrip)
  const editor = useDraftEditor<Expense>({
    create: () => {
      addExpense(tripId)
      return lastOf(tripId, (t) => t.expenses)
    },
    destroy: (id) => deleteExpense(tripId, id),
  })

  if (!trip) return null

  const spent = trip.expenses.reduce((s, e) => s + (e.amount || 0), 0)
  const remaining = trip.budget - spent
  const pct = trip.budget > 0 ? Math.min(100, Math.round((spent / trip.budget) * 100)) : 0
  const travelers = Math.max(1, trip.travelers || 1)

  // breakdown by category
  const byCat = trip.expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + (e.amount || 0)
    return acc
  }, {})

  // planned costs estimated from the rest of the trip
  const planned =
    trip.flights.reduce((s, f) => s + (f.cost || 0), 0) +
    trip.transports.reduce((s, tr) => s + (tr.cost || 0), 0) +
    trip.accommodations.reduce((s, a) => s + (a.cost || 0), 0) +
    trip.days.reduce((s, d) => s + d.activities.reduce((x, a) => x + (a.cost || 0), 0), 0)

  const openNew = editor.openNew

  const sorted = [...trip.expenses].sort((a, b) => (b.dateISO || '').localeCompare(a.dateISO || ''))

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">Budget</h2>
        <Button onClick={openNew}>
          <Plus size={16} /> Add expense
        </Button>
      </div>

      {/* Budget overview */}
      <Card>
        <div className="p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">Spent so far</p>
              <p className="text-3xl font-extrabold text-slate-900">{formatMoney(spent, trip.currency)}</p>
              {travelers > 1 && spent > 0 && (
                <p className="text-xs text-slate-400">≈ {formatMoney(spent / travelers, trip.currency)} per person</p>
              )}
            </div>
            <div className="text-right">
              <Field label="Total budget">
                <div className="flex items-center gap-1">
                  <span className="text-sm text-slate-400">{trip.currency}</span>
                  <Input
                    type="number"
                    min={0}
                    value={trip.budget || ''}
                    onChange={(e) => updateTrip(tripId, { budget: Number(e.target.value) || 0 })}
                    className="w-28 text-right"
                    placeholder="0"
                  />
                </div>
              </Field>
            </div>
          </div>

          {trip.budget > 0 && (
            <>
              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn('h-full rounded-full transition-all', spent > trip.budget ? 'bg-red-500' : 'bg-brand-600')}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-2 text-sm">
                {remaining >= 0 ? (
                  <span className="text-slate-500">
                    <span className="font-semibold text-emerald-600">{formatMoney(remaining, trip.currency)}</span> left ({pct}% used)
                  </span>
                ) : (
                  <span className="font-semibold text-red-600">
                    {formatMoney(Math.abs(remaining), trip.currency)} over budget
                  </span>
                )}
                {travelers > 1 && (
                  <span className="text-slate-400">
                    {' '}· {travelers} travelers · {formatMoney(trip.budget / travelers, trip.currency)}/person
                  </span>
                )}
              </p>
            </>
          )}

          {planned > 0 && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              <TrendingUp size={13} className="text-slate-400" />
              Planned costs from flights, transport, stays & activities: {formatMoney(planned, trip.currency)}
            </p>
          )}
        </div>
      </Card>

      {/* Category breakdown */}
      {spent > 0 && (
        <Card>
          <div className="space-y-2 p-5">
            <p className="text-sm font-semibold text-slate-700">By category</p>
            {Object.entries(byCat)
              .sort((a, b) => b[1] - a[1])
              .map(([cat, amt]) => {
                const catPct = Math.round((amt / spent) * 100)
                return (
                  <div key={cat} className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-sm text-slate-600">{CAT[cat as ExpenseCategory]?.label || cat}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div className={cn('h-full rounded-full', CAT[cat as ExpenseCategory]?.color || 'bg-slate-400')} style={{ width: `${catPct}%` }} />
                    </div>
                    <span className="w-24 shrink-0 text-right text-sm font-medium text-slate-700">{formatMoney(amt, trip.currency)}</span>
                  </div>
                )
              })}
          </div>
        </Card>
      )}

      {/* Expense list */}
      {trip.expenses.length === 0 ? (
        <EmptyState
          icon={<Wallet size={36} />}
          title="No expenses logged"
          subtitle="Track what you spend to stay on budget."
          action={
            <Button onClick={openNew}>
              <Plus size={16} /> Add expense
            </Button>
          }
        />
      ) : (
        <Card>
          <div className="divide-y divide-slate-100">
            {sorted.map((e) => (
              <div key={e.id} className="flex items-center gap-3 p-3">
                <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', CAT[e.category]?.color || 'bg-slate-400')} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800">{e.label || CAT[e.category]?.label || 'Expense'}</p>
                  <p className="text-xs text-slate-400">
                    {CAT[e.category]?.label}
                    {e.dateISO && ` · ${formatDate(e.dateISO, 'MMM d')}`}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-slate-800">{formatMoney(e.amount, trip.currency)}</span>
                <EditDeleteButtons compact onEdit={() => editor.openEdit(e)} onDelete={() => deleteExpense(tripId, e.id)} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {editor.editing && (
        <ExpenseModal
          expense={editor.editing}
          currency={trip.currency}
          onClose={editor.cancel}
          onSave={(patch) => {
            updateExpense(tripId, editor.editing!.id, patch)
            editor.done()
          }}
        />
      )}
    </div>
  )
}

function ExpenseModal({
  expense,
  currency,
  onClose,
  onSave,
}: {
  expense: Expense
  currency: string
  onClose: () => void
  onSave: (patch: Partial<Expense>) => void
}) {
  const [e, setE] = useState<Expense>(expense)
  const set = <K extends keyof Expense>(k: K, v: Expense[K]) => setE((s) => ({ ...s, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title="Expense"
      footer={<SaveCancelFooter onCancel={onClose} onSave={() => onSave(e)} />}
    >
      <div className="space-y-3">
        <Field label="What was it for?">
          <Input autoFocus value={e.label} onChange={(ev) => set('label', ev.target.value)} placeholder="Dinner at izakaya" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Amount (${currency})`}>
            <Input type="number" min={0} value={e.amount || ''} onChange={(ev) => set('amount', Number(ev.target.value) || 0)} />
          </Field>
          <Field label="Date">
            <Input type="date" value={e.dateISO} onChange={(ev) => set('dateISO', ev.target.value)} />
          </Field>
        </div>
        <Field label="Category">
          <Select value={e.category} onChange={(ev) => set('category', ev.target.value as ExpenseCategory)}>
            {Object.entries(CAT).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Modal>
  )
}
