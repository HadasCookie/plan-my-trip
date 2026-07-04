import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  Accommodation,
  Activity,
  AppData,
  ChecklistItem,
  Day,
  Destination,
  Expense,
  Flight,
  FlightSegment,
  Place,
  Transport,
  Trip,
  TripLink,
} from '../types'
import { datesBetween, uid } from '../lib/utils'

const STORAGE_KEY = 'plan-my-trip:v1'
const DATA_VERSION = 6

function emptySegment(s?: Partial<FlightSegment>): FlightSegment {
  return {
    id: uid(),
    airline: '',
    flightNo: '',
    fromAirport: '',
    toAirport: '',
    departISO: '',
    arriveISO: '',
    terminal: '',
    gate: '',
    seat: '',
    ...s,
  }
}

interface TripsState {
  trips: Trip[]
  // trip-level
  createTrip: (input: Partial<Trip>) => string
  updateTrip: (id: string, patch: Partial<Trip>) => void
  deleteTrip: (id: string) => void
  getTrip: (id: string) => Trip | undefined
  syncDays: (tripId: string) => void
  // destinations (multi-city route)
  addDestination: (tripId: string, d?: Partial<Destination>) => void
  updateDestination: (tripId: string, id: string, patch: Partial<Destination>) => void
  deleteDestination: (tripId: string, id: string) => void
  // flights (journeys)
  addFlight: (tripId: string, f?: Partial<Flight>) => void
  updateFlight: (tripId: string, id: string, patch: Partial<Flight>) => void
  deleteFlight: (tripId: string, id: string) => void
  // flight segments (connections within a journey)
  addSegment: (tripId: string, flightId: string, s?: Partial<FlightSegment>) => void
  updateSegment: (tripId: string, flightId: string, segId: string, patch: Partial<FlightSegment>) => void
  deleteSegment: (tripId: string, flightId: string, segId: string) => void
  // transport (in-country trains, car rental, boats, domestic flights…)
  addTransport: (tripId: string, t?: Partial<Transport>) => void
  updateTransport: (tripId: string, id: string, patch: Partial<Transport>) => void
  deleteTransport: (tripId: string, id: string) => void
  // accommodations
  addStay: (tripId: string, s?: Partial<Accommodation>) => void
  updateStay: (tripId: string, id: string, patch: Partial<Accommodation>) => void
  deleteStay: (tripId: string, id: string) => void
  // activities (within a day)
  addActivity: (tripId: string, dayId: string, a?: Partial<Activity>) => void
  updateActivity: (tripId: string, dayId: string, id: string, patch: Partial<Activity>) => void
  deleteActivity: (tripId: string, dayId: string, id: string) => void
  // places
  addPlace: (tripId: string, p?: Partial<Place>) => void
  updatePlace: (tripId: string, id: string, patch: Partial<Place>) => void
  deletePlace: (tripId: string, id: string) => void
  // links
  addLink: (tripId: string, l?: Partial<TripLink>) => void
  updateLink: (tripId: string, id: string, patch: Partial<TripLink>) => void
  deleteLink: (tripId: string, id: string) => void
  // expenses
  addExpense: (tripId: string, e?: Partial<Expense>) => void
  updateExpense: (tripId: string, id: string, patch: Partial<Expense>) => void
  deleteExpense: (tripId: string, id: string) => void
  // checklist (bookings, decisions, warnings…)
  addChecklistItem: (tripId: string, c?: Partial<ChecklistItem>) => void
  updateChecklistItem: (tripId: string, id: string, patch: Partial<ChecklistItem>) => void
  deleteChecklistItem: (tripId: string, id: string) => void
  // import / replace
  importTrip: (trip: Trip) => string
  replaceAll: (data: AppData) => void
  // cloud sync: apply changes coming FROM the server (won't re-trigger a push)
  applyRemoteUpsert: (trip: Trip) => void
  applyRemoteDelete: (id: string) => void
}

function newTrip(input: Partial<Trip>): Trip {
  const trip: Trip = {
    id: uid(),
    name: input.name || 'Untitled Trip',
    destination: input.destination || '',
    destinations: input.destinations || [],
    startDate: input.startDate || '',
    endDate: input.endDate || '',
    coverColor: input.coverColor || 'teal',
    currency: input.currency || 'USD',
    budget: input.budget ?? 0,
    travelers: input.travelers ?? 1,
    notes: input.notes || '',
    flights: [],
    transports: [],
    checklist: [],
    accommodations: [],
    days: [],
    places: [],
    links: [],
    expenses: [],
    createdAt: new Date().toISOString(),
    ...input,
    // ensure arrays exist even if input partially provided
    ...(input.days ? { days: input.days } : {}),
  }
  // never let a spread `id: undefined` (e.g. from import) wipe out the id
  if (!trip.id) trip.id = uid()
  return trip
}

/** Reconcile a trip's day list with its date range, preserving existing day data. */
function reconcileDays(trip: Trip): Day[] {
  const wanted = datesBetween(trip.startDate, trip.endDate)
  const byDate = new Map(trip.days.map((d) => [d.dateISO, d]))
  return wanted.map(
    (dateISO) =>
      byDate.get(dateISO) || {
        id: uid(),
        dateISO,
        title: '',
        activities: [],
      },
  )
}

/** Bring a trip object (possibly from an older version or import) up to the current shape. */
function migrateTrip(raw: any): Trip {
  const t = { ...raw }
  if (!t.id) t.id = uid() // heal imported trips that lost their id (pre-fix bug)
  if (typeof t.travelers !== 'number' || t.travelers < 1) t.travelers = 1
  if (!Array.isArray(t.destinations)) t.destinations = []
  if (!Array.isArray(t.transports)) t.transports = []
  if (!Array.isArray(t.checklist)) t.checklist = []
  if (!Array.isArray(t.flights)) t.flights = []
  t.flights = t.flights.map((f: any, i: number) => {
    if (Array.isArray(f.segments)) {
      return { label: f.label || '', confirmation: '', cost: 0, notes: '', ...f }
    }
    // legacy flat flight → single segment
    return {
      id: f.id || uid(),
      label: f.label || (i === 0 ? 'Outbound' : i === 1 ? 'Return' : `Flight ${i + 1}`),
      segments: [
        emptySegment({
          airline: f.airline || '',
          flightNo: f.flightNo || '',
          fromAirport: f.fromAirport || '',
          toAirport: f.toAirport || '',
          departISO: f.departISO || '',
          arriveISO: f.arriveISO || '',
          terminal: f.terminal || '',
          gate: f.gate || '',
          seat: f.seat || '',
        }),
      ],
      confirmation: f.confirmation || '',
      cost: f.cost || 0,
      notes: f.notes || '',
    }
  })
  return t as Trip
}

export const useTrips = create<TripsState>()(
  persist(
    (set, get) => {
      // helper to mutate a single trip immutably
      const editTrip = (tripId: string, fn: (t: Trip) => Trip) =>
        set((state) => ({
          trips: state.trips.map((t) => (t.id === tripId ? fn(t) : t)),
        }))

      return {
        trips: [],

        createTrip: (input) => {
          const trip = newTrip(input)
          trip.days = reconcileDays(trip)
          set((state) => ({ trips: [trip, ...state.trips] }))
          return trip.id
        },

        updateTrip: (id, patch) =>
          editTrip(id, (t) => {
            const merged = { ...t, ...patch }
            // if dates changed, re-sync days
            if (patch.startDate !== undefined || patch.endDate !== undefined) {
              merged.days = reconcileDays(merged)
            }
            return merged
          }),

        deleteTrip: (id) => set((state) => ({ trips: state.trips.filter((t) => t.id !== id) })),

        getTrip: (id) => get().trips.find((t) => t.id === id),

        syncDays: (tripId) => editTrip(tripId, (t) => ({ ...t, days: reconcileDays(t) })),

        // ---- destinations ----
        addDestination: (tripId, d) =>
          editTrip(tripId, (t) => ({
            ...t,
            destinations: [
              ...t.destinations,
              {
                id: uid(),
                place: '',
                arriveISO: '',
                departISO: '',
                kind: 'stop',
                notes: '',
                ...d,
              },
            ],
          })),
        updateDestination: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            destinations: t.destinations.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deleteDestination: (tripId, id) =>
          editTrip(tripId, (t) => ({
            ...t,
            destinations: t.destinations.filter((x) => x.id !== id),
          })),

        // ---- flights (journeys) ----
        addFlight: (tripId, f) =>
          editTrip(tripId, (t) => {
            const defaultLabel =
              t.flights.length === 0 ? 'Outbound' : t.flights.length === 1 ? 'Return' : `Flight ${t.flights.length + 1}`
            return {
              ...t,
              flights: [
                ...t.flights,
                {
                  id: uid(),
                  label: defaultLabel,
                  segments: [emptySegment()],
                  confirmation: '',
                  cost: 0,
                  notes: '',
                  ...f,
                },
              ],
            }
          }),
        updateFlight: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            flights: t.flights.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deleteFlight: (tripId, id) =>
          editTrip(tripId, (t) => ({ ...t, flights: t.flights.filter((x) => x.id !== id) })),

        // ---- flight segments ----
        addSegment: (tripId, flightId, s) =>
          editTrip(tripId, (t) => ({
            ...t,
            flights: t.flights.map((fl) =>
              fl.id === flightId ? { ...fl, segments: [...fl.segments, emptySegment(s)] } : fl,
            ),
          })),
        updateSegment: (tripId, flightId, segId, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            flights: t.flights.map((fl) =>
              fl.id === flightId
                ? { ...fl, segments: fl.segments.map((sg) => (sg.id === segId ? { ...sg, ...patch } : sg)) }
                : fl,
            ),
          })),
        deleteSegment: (tripId, flightId, segId) =>
          editTrip(tripId, (t) => ({
            ...t,
            flights: t.flights.map((fl) =>
              fl.id === flightId
                ? { ...fl, segments: fl.segments.filter((sg) => sg.id !== segId) }
                : fl,
            ),
          })),

        // ---- transport ----
        addTransport: (tripId, tr) =>
          editTrip(tripId, (t) => ({
            ...t,
            transports: [
              ...t.transports,
              {
                id: uid(),
                mode: 'train',
                label: '',
                from: '',
                to: '',
                provider: '',
                reference: '',
                departISO: '',
                arriveISO: '',
                cost: 0,
                url: '',
                booked: false,
                notes: '',
                ...tr,
              },
            ],
          })),
        updateTransport: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            transports: t.transports.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deleteTransport: (tripId, id) =>
          editTrip(tripId, (t) => ({ ...t, transports: t.transports.filter((x) => x.id !== id) })),

        // ---- stays ----
        addStay: (tripId, s) =>
          editTrip(tripId, (t) => ({
            ...t,
            accommodations: [
              ...t.accommodations,
              {
                id: uid(),
                name: '',
                address: '',
                checkInISO: '',
                checkOutISO: '',
                confirmation: '',
                url: '',
                cost: 0,
                notes: '',
                ...s,
              },
            ],
          })),
        updateStay: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            accommodations: t.accommodations.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deleteStay: (tripId, id) =>
          editTrip(tripId, (t) => ({
            ...t,
            accommodations: t.accommodations.filter((x) => x.id !== id),
          })),

        // ---- activities ----
        addActivity: (tripId, dayId, a) =>
          editTrip(tripId, (t) => ({
            ...t,
            days: t.days.map((d) =>
              d.id === dayId
                ? {
                    ...d,
                    activities: [
                      ...d.activities,
                      {
                        id: uid(),
                        time: '',
                        title: '',
                        category: 'sightseeing',
                        location: '',
                        notes: '',
                        cost: 0,
                        url: '',
                        done: false,
                        ...a,
                      },
                    ],
                  }
                : d,
            ),
          })),
        updateActivity: (tripId, dayId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            days: t.days.map((d) =>
              d.id === dayId
                ? { ...d, activities: d.activities.map((x) => (x.id === id ? { ...x, ...patch } : x)) }
                : d,
            ),
          })),
        deleteActivity: (tripId, dayId, id) =>
          editTrip(tripId, (t) => ({
            ...t,
            days: t.days.map((d) =>
              d.id === dayId ? { ...d, activities: d.activities.filter((x) => x.id !== id) } : d,
            ),
          })),

        // ---- places ----
        addPlace: (tripId, p) =>
          editTrip(tripId, (t) => ({
            ...t,
            places: [
              ...t.places,
              {
                id: uid(),
                name: '',
                category: 'landmark',
                mapUrl: '',
                notes: '',
                visited: false,
                ...p,
              },
            ],
          })),
        updatePlace: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            places: t.places.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deletePlace: (tripId, id) =>
          editTrip(tripId, (t) => ({ ...t, places: t.places.filter((x) => x.id !== id) })),

        // ---- links ----
        addLink: (tripId, l) =>
          editTrip(tripId, (t) => ({
            ...t,
            links: [
              ...t.links,
              { id: uid(), title: '', url: '', category: 'booking', ...l },
            ],
          })),
        updateLink: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            links: t.links.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deleteLink: (tripId, id) =>
          editTrip(tripId, (t) => ({ ...t, links: t.links.filter((x) => x.id !== id) })),

        // ---- expenses ----
        addExpense: (tripId, e) =>
          editTrip(tripId, (t) => ({
            ...t,
            expenses: [
              ...t.expenses,
              {
                id: uid(),
                label: '',
                amount: 0,
                category: 'other',
                dateISO: t.startDate || '',
                ...e,
              },
            ],
          })),
        updateExpense: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            expenses: t.expenses.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deleteExpense: (tripId, id) =>
          editTrip(tripId, (t) => ({ ...t, expenses: t.expenses.filter((x) => x.id !== id) })),

        // ---- checklist ----
        addChecklistItem: (tripId, c) =>
          editTrip(tripId, (t) => ({
            ...t,
            checklist: [
              ...t.checklist,
              { id: uid(), title: '', category: 'booking', dueISO: '', done: false, notes: '', ...c },
            ],
          })),
        updateChecklistItem: (tripId, id, patch) =>
          editTrip(tripId, (t) => ({
            ...t,
            checklist: t.checklist.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          })),
        deleteChecklistItem: (tripId, id) =>
          editTrip(tripId, (t) => ({ ...t, checklist: t.checklist.filter((x) => x.id !== id) })),

        // ---- import / replace ----
        importTrip: (trip) => {
          const migrated = migrateTrip(trip)
          const clone = newTrip({ ...migrated, id: undefined as unknown as string })
          // copy nested arrays as-is
          clone.flights = migrated.flights || []
          clone.transports = migrated.transports || []
          clone.destinations = migrated.destinations || []
          clone.accommodations = migrated.accommodations || []
          clone.days = migrated.days || []
          clone.places = migrated.places || []
          clone.links = migrated.links || []
          clone.expenses = migrated.expenses || []
          clone.checklist = migrated.checklist || []
          clone.name = migrated.name ? `${migrated.name}` : 'Imported Trip'
          clone.days = reconcileDays(clone)
          set((state) => ({ trips: [clone, ...state.trips] }))
          return clone.id
        },

        replaceAll: (data) => set({ trips: data.trips || [] }),

        applyRemoteUpsert: (trip) =>
          set((state) => {
            const idx = state.trips.findIndex((t) => t.id === trip.id)
            if (idx === -1) return { trips: [migrateTrip(trip), ...state.trips] }
            const trips = [...state.trips]
            trips[idx] = migrateTrip(trip)
            return { trips }
          }),

        applyRemoteDelete: (id) =>
          set((state) => ({ trips: state.trips.filter((t) => t.id !== id) })),
      }
    },
    {
      name: STORAGE_KEY,
      version: DATA_VERSION,
      migrate: (persisted: any) => {
        if (persisted && Array.isArray(persisted.trips)) {
          persisted.trips = persisted.trips.map(migrateTrip)
        }
        return persisted
      },
    },
  ),
)
