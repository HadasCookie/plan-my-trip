// ---- Core data model for Plan My Trip ----
// Everything a user plans lives inside a single Trip object.

export type ID = string

// A single leg of a flight journey (one takeoff → one landing).
export interface FlightSegment {
  id: ID
  airline: string
  flightNo: string
  fromAirport: string // e.g. "TLV — Ben Gurion"
  toAirport: string
  departISO: string // datetime-local string, e.g. 2026-07-01T08:30
  arriveISO: string
  terminal: string
  gate: string
  seat: string
}

// A flight journey from origin to final destination. May have connections,
// in which case `segments` has more than one entry and the layover/waiting
// time between consecutive segments is computed automatically.
export interface Flight {
  id: ID
  label: string // optional name e.g. "Outbound", "Return"
  segments: FlightSegment[]
  confirmation: string
  cost: number
  notes: string
}

export type TransportMode =
  | 'flight' // internal/domestic flight, e.g. Lima → Cusco
  | 'train'
  | 'bus'
  | 'car' // car rental
  | 'boat'
  | 'ferry'
  | 'taxi'
  | 'other'

// In-country / regional transport that isn't part of the main international flights:
// trains to pre-book, car rentals, boats, domestic flights, etc.
export interface Transport {
  id: ID
  mode: TransportMode
  label: string // e.g. "Lima → Cusco" or "Car rental — Cancún"
  from: string // origin or pick-up location
  to: string // destination or drop-off location
  provider: string // airline / rail co. / rental company / operator
  reference: string // booking reference / confirmation
  departISO: string // datetime-local — departure or pick-up
  arriveISO: string // datetime-local — arrival or drop-off
  cost: number
  url: string
  booked: boolean // false = still needs booking
  notes: string
}

export interface Accommodation {
  id: ID
  name: string
  address: string
  checkInISO: string // date or datetime-local
  checkOutISO: string
  confirmation: string
  url: string
  cost: number
  notes: string
}

export type ActivityCategory =
  | 'sightseeing'
  | 'food'
  | 'transport'
  | 'activity'
  | 'adventure'
  | 'rest'
  | 'shopping'
  | 'other'

export interface Activity {
  id: ID
  time: string // "HH:mm" — empty string means unscheduled
  title: string
  category: ActivityCategory
  location: string
  notes: string
  cost: number
  url: string
  done: boolean
}

export interface Day {
  id: ID
  dateISO: string // "YYYY-MM-DD"
  title: string // optional label, e.g. "Old City day"
  activities: Activity[]
}

export type PlaceCategory =
  | 'landmark'
  | 'restaurant'
  | 'museum'
  | 'nature'
  | 'shopping'
  | 'nightlife'
  | 'other'

export interface Place {
  id: ID
  name: string
  category: PlaceCategory
  mapUrl: string
  notes: string
  visited: boolean
}

export type LinkCategory =
  | 'booking'
  | 'transport'
  | 'guide'
  | 'document'
  | 'food'
  | 'other'

export interface TripLink {
  id: ID
  title: string
  url: string
  category: LinkCategory
}

export type ExpenseCategory =
  | 'flights'
  | 'lodging'
  | 'food'
  | 'transport'
  | 'activities'
  | 'shopping'
  | 'other'

export interface Expense {
  id: ID
  label: string
  amount: number
  category: ExpenseCategory
  dateISO: string // "YYYY-MM-DD"
}

// A stop / place on a multi-city trip, in order of visit.
export interface Destination {
  id: ID
  place: string // e.g. "Barcelona" or "Copenhagen"
  arriveISO: string // "YYYY-MM-DD"
  departISO: string // "YYYY-MM-DD"
  kind: 'stop' | 'layover' // layover = passing through (e.g. a connection city)
  notes: string
  lat?: number // cached geocode, for the map
  lng?: number
}

export type ChecklistCategory =
  | 'warning' // a rule/constraint to keep in mind (rendered as an alert, not a task)
  | 'urgent' // time-critical to-do
  | 'booking' // something to book, often with a deadline
  | 'decision' // an open decision to make
  | 'packing'
  | 'health'
  | 'document'
  | 'general'

export interface ChecklistItem {
  id: ID
  title: string
  category: ChecklistCategory
  dueISO: string // optional "YYYY-MM-DD" deadline
  done: boolean
  notes: string
}

export interface Trip {
  id: ID
  name: string
  destination: string // freeform headline summary (legacy / quick label)
  destinations: Destination[] // structured multi-city route
  startDate: string // "YYYY-MM-DD"
  endDate: string // "YYYY-MM-DD"
  coverColor: string // tailwind-ish gradient key, see lib/colors
  currency: string // ISO code e.g. "USD"
  budget: number
  travelers: number // number of people the budget covers
  notes: string
  flights: Flight[]
  transports: Transport[]
  accommodations: Accommodation[]
  days: Day[]
  places: Place[]
  links: TripLink[]
  expenses: Expense[]
  checklist: ChecklistItem[]
  createdAt: string
}

export interface AppData {
  version: number
  trips: Trip[]
}
