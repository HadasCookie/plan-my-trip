// Minimal IATA → IANA timezone lookup so flight durations/layovers are computed
// against true UTC instants (DST-correct) instead of naive wall-clock subtraction.
// Covers the trip's airports plus major world hubs; unknown airports fall back to
// a naive (same-zone) calculation, flagged as inexact.

import { formatDuration } from './utils'

const AIRPORT_TZ: Record<string, string> = {
  // Trip airports
  TLV: 'Asia/Jerusalem',
  MAD: 'Europe/Madrid',
  BCN: 'Europe/Madrid',
  LIM: 'America/Lima',
  CUZ: 'America/Lima',
  IQT: 'America/Lima',
  ATA: 'America/Lima', // Huaraz / Anta
  CUN: 'America/Cancun',
  MEX: 'America/Mexico_City',
  // Major hubs
  JFK: 'America/New_York',
  EWR: 'America/New_York',
  MIA: 'America/New_York',
  ATL: 'America/New_York',
  ORD: 'America/Chicago',
  DFW: 'America/Chicago',
  LAX: 'America/Los_Angeles',
  SFO: 'America/Los_Angeles',
  YYZ: 'America/Toronto',
  YVR: 'America/Vancouver',
  GRU: 'America/Sao_Paulo',
  GIG: 'America/Sao_Paulo',
  EZE: 'America/Argentina/Buenos_Aires',
  SCL: 'America/Santiago',
  BOG: 'America/Bogota',
  PTY: 'America/Panama',
  LHR: 'Europe/London',
  LGW: 'Europe/London',
  DUB: 'Europe/Dublin',
  CDG: 'Europe/Paris',
  ORY: 'Europe/Paris',
  AMS: 'Europe/Amsterdam',
  BRU: 'Europe/Brussels',
  FRA: 'Europe/Berlin',
  MUC: 'Europe/Berlin',
  ZRH: 'Europe/Zurich',
  VIE: 'Europe/Vienna',
  FCO: 'Europe/Rome',
  LIS: 'Europe/Lisbon',
  ATH: 'Europe/Athens',
  CPH: 'Europe/Copenhagen',
  ARN: 'Europe/Stockholm',
  OSL: 'Europe/Oslo',
  HEL: 'Europe/Helsinki',
  IST: 'Europe/Istanbul',
  DXB: 'Asia/Dubai',
  DOH: 'Asia/Qatar',
  DEL: 'Asia/Kolkata',
  BOM: 'Asia/Kolkata',
  BKK: 'Asia/Bangkok',
  SIN: 'Asia/Singapore',
  HKG: 'Asia/Hong_Kong',
  PVG: 'Asia/Shanghai',
  PEK: 'Asia/Shanghai',
  NRT: 'Asia/Tokyo',
  HND: 'Asia/Tokyo',
  ICN: 'Asia/Seoul',
  SYD: 'Australia/Sydney',
  MEL: 'Australia/Melbourne',
  AKL: 'Pacific/Auckland',
}

/** Pull a 3-letter IATA code from a free-text airport field like "TLV — Ben Gurion". */
export function parseIata(airport: string): string | null {
  const m = airport.trim().match(/^[A-Za-z]{3}\b/)
  return m ? m[0].toUpperCase() : null
}

export function tzForAirport(airport: string): string | null {
  const code = parseIata(airport)
  return code ? AIRPORT_TZ[code] || null : null
}

/** Offset (minutes) of a tz at a given UTC instant — DST-aware via Intl. */
function tzOffsetMin(tz: string, utcMs: number): number {
  const d = new Date(utcMs)
  const asTz = new Date(d.toLocaleString('en-US', { timeZone: tz }))
  const asUtc = new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }))
  return Math.round((asTz.getTime() - asUtc.getTime()) / 60000)
}

/** Convert a wall-clock "YYYY-MM-DDTHH:mm" in tz to a true UTC millisecond value. */
function zonedToUtcMs(localISO: string, tz: string): number {
  const guess = Date.parse(`${localISO.length === 16 ? localISO + ':00' : localISO}Z`)
  if (Number.isNaN(guess)) return NaN
  const off = tzOffsetMin(tz, guess)
  return guess - off * 60000
}

export interface Duration {
  minutes: number
  exact: boolean // true when both timezones were resolved
}

/** True minutes between two local times at (possibly different) airports. */
export function airportMinutesBetween(
  aISO: string,
  aAirport: string,
  bISO: string,
  bAirport: string,
): Duration | null {
  if (!aISO || !bISO) return null
  const aTz = tzForAirport(aAirport)
  const bTz = tzForAirport(bAirport)
  if (aTz && bTz) {
    const ms = zonedToUtcMs(bISO, bTz) - zonedToUtcMs(aISO, aTz)
    if (Number.isNaN(ms)) return null
    return { minutes: Math.round(ms / 60000), exact: true }
  }
  // fall back to naive same-zone subtraction
  const a = Date.parse(aISO)
  const b = Date.parse(bISO)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return { minutes: Math.round((b - a) / 60000), exact: false }
}

export interface AirportLayover extends Duration {
  label: string
  long: boolean
  overnight: boolean
}

/** Layover between two segments, timezone-aware. */
export function airportLayover(
  arriveISO: string,
  arriveAirport: string,
  departISO: string,
  departAirport: string,
): AirportLayover | null {
  const d = airportMinutesBetween(arriveISO, arriveAirport, departISO, departAirport)
  if (!d || d.minutes <= 0) return null
  const crossesDay = arriveISO.slice(0, 10) !== departISO.slice(0, 10)
  return {
    ...d,
    label: formatDuration(d.minutes),
    long: d.minutes >= 240,
    overnight: crossesDay || d.minutes >= 600,
  }
}
