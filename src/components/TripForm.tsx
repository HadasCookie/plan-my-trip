import { useState } from 'react'
import type { Trip } from '../types'
import { Field, Input, Modal, SaveCancelFooter, Select } from './ui'
import { COVER_COLORS } from '../lib/colors'
import { CURRENCIES, cn } from '../lib/utils'

export interface TripFormValues {
  name: string
  destination: string
  startDate: string
  endDate: string
  coverColor: string
  currency: string
  budget: number
  travelers: number
}

export function TripForm({
  open,
  onClose,
  onSubmit,
  initial,
  submitLabel = 'Create trip',
  title = 'New trip',
}: {
  open: boolean
  onClose: () => void
  onSubmit: (values: TripFormValues) => void
  initial?: Partial<Trip>
  submitLabel?: string
  title?: string
}) {
  const [values, setValues] = useState<TripFormValues>({
    name: initial?.name || '',
    destination: initial?.destination || '',
    startDate: initial?.startDate || '',
    endDate: initial?.endDate || '',
    coverColor: initial?.coverColor || 'teal',
    currency: initial?.currency || 'USD',
    budget: initial?.budget ?? 0,
    travelers: initial?.travelers ?? 1,
  })

  const set = <K extends keyof TripFormValues>(k: K, v: TripFormValues[K]) =>
    setValues((s) => ({ ...s, [k]: v }))

  const valid =
    values.name.trim() !== '' &&
    values.startDate !== '' &&
    values.endDate !== '' &&
    values.endDate >= values.startDate

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <SaveCancelFooter
          onCancel={onClose}
          onSave={() => valid && onSubmit(values)}
          saveLabel={submitLabel}
          saveDisabled={!valid}
        />
      }
    >
      <div className="space-y-4">
        <Field label="Trip name *">
          <Input
            autoFocus
            placeholder="Summer in Japan"
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </Field>
        <Field label="Destination">
          <Input
            placeholder="Tokyo, Kyoto, Osaka"
            value={values.destination}
            onChange={(e) => set('destination', e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date *">
            <Input
              type="date"
              value={values.startDate}
              onChange={(e) => set('startDate', e.target.value)}
            />
          </Field>
          <Field label="End date *">
            <Input
              type="date"
              min={values.startDate || undefined}
              value={values.endDate}
              onChange={(e) => set('endDate', e.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Currency">
            <Select value={values.currency} onChange={(e) => set('currency', e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Travelers" hint="How many people the budget covers">
            <Input
              type="number"
              min={1}
              value={values.travelers || 1}
              onChange={(e) => set('travelers', Math.max(1, Number(e.target.value) || 1))}
            />
          </Field>
        </div>
        <Field label="Total budget (optional)">
          <Input
            type="number"
            min={0}
            placeholder="0"
            value={values.budget || ''}
            onChange={(e) => set('budget', Number(e.target.value) || 0)}
          />
        </Field>
        <Field label="Cover color">
          <div className="flex flex-wrap gap-2">
            {COVER_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => set('coverColor', c.key)}
                className={cn(
                  'h-9 w-9 rounded-full bg-gradient-to-br ring-offset-2 transition',
                  c.gradient,
                  values.coverColor === c.key
                    ? 'ring-2 ring-brand-600'
                    : 'ring-1 ring-transparent hover:ring-slate-300',
                )}
                aria-label={c.key}
              />
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  )
}
