import { differenceInCalendarDays, eachDayOfInterval, format, parseISO } from 'date-fns'

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/** Build a list of "YYYY-MM-DD" strings between two dates, inclusive. */
export function datesBetween(startISO: string, endISO: string): string[] {
  if (!startISO || !endISO) return []
  const start = parseISO(startISO)
  const end = parseISO(endISO)
  if (end < start) return []
  return eachDayOfInterval({ start, end }).map((d) => format(d, 'yyyy-MM-dd'))
}

export function formatDate(iso: string, fmt = 'EEE, MMM d'): string {
  if (!iso) return ''
  try {
    return format(parseISO(iso), fmt)
  } catch {
    return iso
  }
}

export function formatDateTime(iso: string): string {
  if (!iso) return ''
  try {
    return format(parseISO(iso), 'MMM d, HH:mm')
  } catch {
    return iso
  }
}

/** Whole days until a date. Negative = in the past, 0 = today. */
export function daysUntil(iso: string): number {
  if (!iso) return 0
  return differenceInCalendarDays(parseISO(iso), startOfToday())
}

function startOfToday(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

/** Minutes between two datetime-local / ISO strings. Returns null if either is missing or invalid. */
export function minutesBetween(aISO: string, bISO: string): number | null {
  if (!aISO || !bISO) return null
  const a = new Date(aISO).getTime()
  const b = new Date(bISO).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.round((b - a) / 60000)
}

/** Human duration like "2h 15m", "45m", "1d 3h". */
export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes))
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  const parts: string[] = []
  if (d) parts.push(`${d}d`)
  if (h) parts.push(`${h}h`)
  if (m && !d) parts.push(`${m}m`) // hide minutes once we're into days
  return parts.join(' ') || '0m'
}

export interface LayoverInfo {
  minutes: number
  label: string // formatted duration
  long: boolean // >= 4h — tight-ish, worth noting
  overnight: boolean // crosses a calendar day or >= 10h — likely needs a hotel
}

/** Describe the wait between two segments (arrive of one, depart of the next). */
export function layoverInfo(arriveISO: string, departISO: string): LayoverInfo | null {
  const minutes = minutesBetween(arriveISO, departISO)
  if (minutes === null || minutes <= 0) return null
  const crossesDay =
    !!arriveISO && !!departISO && arriveISO.slice(0, 10) !== departISO.slice(0, 10)
  return {
    minutes,
    label: formatDuration(minutes),
    long: minutes >= 240,
    overnight: crossesDay || minutes >= 600,
  }
}

export function tripStatus(startDate: string, endDate: string): 'upcoming' | 'active' | 'past' {
  const toStart = daysUntil(startDate)
  const toEnd = daysUntil(endDate)
  if (toEnd < 0) return 'past'
  if (toStart <= 0 && toEnd >= 0) return 'active'
  return 'upcoming'
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  ILS: '₪',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
  CHF: 'CHF',
  THB: '฿',
  INR: '₹',
}

export function currencySymbol(code: string): string {
  return CURRENCY_SYMBOLS[code] || code + ' '
}

export function formatMoney(amount: number, currency: string): string {
  const symbol = currencySymbol(currency)
  const value = (amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })
  return `${symbol}${value}`
}

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'ILS', 'JPY', 'AUD', 'CAD', 'CHF', 'THB', 'INR']

/** Which destination/place covers a given "YYYY-MM-DD" date, if any. */
export function placeForDate(
  destinations: Array<{ place: string; arriveISO: string; departISO: string }>,
  dateISO: string,
): string {
  if (!dateISO) return ''
  const hit = destinations.find(
    (d) => d.arriveISO && d.departISO && dateISO >= d.arriveISO && dateISO <= d.departISO,
  )
  return hit?.place || ''
}
