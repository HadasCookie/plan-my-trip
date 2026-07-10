import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { useTrips } from '../store/useTrips'
import type { Trip } from '../types'

// Whole-trip, last-write-wins sync. Each trip is one row (`data` jsonb).
// - On start: pull remote trips into the store, push up any local-only trips.
// - Local store change → debounced push of changed/removed trips.
// - Realtime row change → apply to the store (skipping our own echoes).

let channel: RealtimeChannel | null = null
let unsubscribeStore: (() => void) | null = null
let pushTimer: ReturnType<typeof setTimeout> | null = null
let ownerId: string | null = null

// last JSON we know the server has, per trip id — the echo guard
const snapshots = new Map<string, string>()
// collaborators per trip (emails), hydrated on pull, updated on share
const collaborators = new Map<string, string[]>()

const nowIso = () => new Date().toISOString()

// Order-independent JSON. Supabase stores `data` as jsonb and returns it with
// keys reordered, and migrateTrip() also reshuffles keys — so a plain
// JSON.stringify comparison never recognises our own echo, causing a perpetual
// push→echo→apply loop that clobbers in-progress edits. Sorting keys first
// makes the echo guard reliable.
function stable(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.keys(val as object)
          .sort()
          .reduce((o, k) => ((o[k] = (val as Record<string, unknown>)[k]), o), {} as Record<string, unknown>)
      : val,
  )
}

export function isSyncing() {
  return ownerId !== null
}

export async function startSync(userId: string) {
  if (!supabase || ownerId) return
  ownerId = userId

  // 1. pull everything I can see
  const { data: rows, error } = await supabase.from('trips').select('*')
  if (error) {
    console.warn('[sync] pull failed:', error.message)
  }
  for (const row of rows || []) {
    snapshots.set(row.id, stable(row.data))
    collaborators.set(row.id, row.collaborators || [])
    useTrips.getState().applyRemoteUpsert(row.data as Trip)
  }

  // 2. push local trips that aren't on the server yet (owned by me)
  for (const trip of useTrips.getState().trips) {
    if (!snapshots.has(trip.id)) await pushTrip(trip)
  }

  // 3. react to local changes
  unsubscribeStore = useTrips.subscribe(() => schedulePush())

  // 4. react to remote changes
  channel = supabase
    .channel('trips-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, (payload) => {
      if (payload.eventType === 'DELETE') {
        const id = (payload.old as { id?: string }).id
        if (id && snapshots.has(id)) {
          snapshots.delete(id)
          collaborators.delete(id)
          useTrips.getState().applyRemoteDelete(id)
        }
        return
      }
      const row = payload.new as { id: string; data: Trip; collaborators?: string[] }
      const incoming = stable(row.data)
      if (snapshots.get(row.id) === incoming) return // our own echo
      snapshots.set(row.id, incoming)
      collaborators.set(row.id, row.collaborators || [])
      useTrips.getState().applyRemoteUpsert(row.data)
    })
    .subscribe()
}

export function stopSync() {
  if (pushTimer) clearTimeout(pushTimer)
  unsubscribeStore?.()
  unsubscribeStore = null
  if (channel && supabase) supabase.removeChannel(channel)
  channel = null
  snapshots.clear()
  collaborators.clear()
  ownerId = null
}

function schedulePush() {
  if (!supabase || !ownerId) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(async () => {
    const trips = useTrips.getState().trips
    const liveIds = new Set(trips.map((t) => t.id))
    // deletions
    for (const id of [...snapshots.keys()]) {
      if (!liveIds.has(id)) {
        await supabase!.from('trips').delete().eq('id', id)
        snapshots.delete(id)
        collaborators.delete(id)
      }
    }
    // inserts / updates
    for (const trip of trips) {
      if (snapshots.get(trip.id) !== stable(trip)) await pushTrip(trip)
    }
  }, 700)
}

async function pushTrip(trip: Trip) {
  if (!supabase || !ownerId) return
  const isNew = !snapshots.has(trip.id)
  if (isNew) {
    const { error } = await supabase
      .from('trips')
      .insert({ id: trip.id, owner: ownerId, collaborators: [], data: trip, updated_at: nowIso() })
    if (error) return console.warn('[sync] insert failed:', error.message)
    collaborators.set(trip.id, [])
  } else {
    const { error } = await supabase
      .from('trips')
      .update({ data: trip, updated_at: nowIso() })
      .eq('id', trip.id)
    if (error) return console.warn('[sync] update failed:', error.message)
  }
  snapshots.set(trip.id, stable(trip))
}

// ---- Sharing ----

export function getCollaborators(tripId: string): string[] {
  return collaborators.get(tripId) || []
}

export async function setCollaborators(tripId: string, emails: string[]): Promise<string | null> {
  if (!supabase) return 'Sync is not configured.'
  const cleaned = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))]
  const { error } = await supabase.from('trips').update({ collaborators: cleaned }).eq('id', tripId)
  if (error) return error.message
  collaborators.set(tripId, cleaned)
  return null
}
