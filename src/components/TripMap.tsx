import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Destination } from '../types'
import { formatDate } from '../lib/utils'

type LatLng = [number, number]

const STOP_COLOR = '#0d9488' // teal
const LAYOVER_COLOR = '#d97706' // amber

function hasCoords(d: Destination): d is Destination & { lat: number; lng: number } {
  return typeof d.lat === 'number' && typeof d.lng === 'number'
}

/** Quadratic-bezier curve between two points, bowed perpendicular to the path. */
function curve(a: LatLng, b: LatLng, bend = 0.18): LatLng[] {
  const mid: LatLng = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const dLat = b[0] - a[0]
  const dLng = b[1] - a[1]
  const ctrl: LatLng = [mid[0] - dLng * bend, mid[1] + dLat * bend]
  const pts: LatLng[] = []
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const lat = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * ctrl[0] + t * t * b[0]
    const lng = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * ctrl[1] + t * t * b[1]
    pts.push([lat, lng])
  }
  return pts
}

function pinIcon(n: number, color: string) {
  return L.divIcon({
    className: 'trip-pin',
    html: `<div style="background:${color}">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function arrowIcon(angleDeg: number) {
  return L.divIcon({
    className: 'trip-arrow',
    html: `<div style="transform: rotate(${angleDeg}deg)">➤</div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
}

/** Fit the map to all plotted points whenever they change. */
function FitBounds({ points }: { points: LatLng[] }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 1) {
      map.setView(points[0], 6)
    } else if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 8 })
    }
  }, [map, points])
  return null
}

export function TripMap({ destinations }: { destinations: Destination[] }) {
  const located = useMemo(() => destinations.filter(hasCoords), [destinations])

  // Nudge markers that share the same coordinates (e.g. the same layover city
  // visited twice) so every pin stays visible.
  const placed = useMemo(() => {
    const seen = new Map<string, number>()
    return located.map((d) => {
      const k = `${d.lat.toFixed(3)},${d.lng.toFixed(3)}`
      const count = seen.get(k) || 0
      seen.set(k, count + 1)
      if (count === 0) return { d, lat: d.lat, lng: d.lng }
      const angle = count * 75 * (Math.PI / 180)
      const r = 0.4 * count
      return { d, lat: d.lat + Math.sin(angle) * r, lng: d.lng + Math.cos(angle) * r }
    })
  }, [located])

  const points = useMemo<LatLng[]>(() => placed.map((p) => [p.lat, p.lng]), [placed])

  // Build the curved legs + an arrowhead at each leg's midpoint.
  const legs = useMemo(() => {
    const out: { path: LatLng[]; mid: LatLng; angle: number }[] = []
    for (let i = 0; i < placed.length - 1; i++) {
      const a: LatLng = [placed[i].lat, placed[i].lng]
      const b: LatLng = [placed[i + 1].lat, placed[i + 1].lng]
      if (a[0] === b[0] && a[1] === b[1]) continue
      const path = curve(a, b)
      const m = Math.floor(path.length / 2)
      const prev = path[m - 1] || a
      const next = path[m + 1] || b
      // planar screen angle (north up): rotate ➤ (points east) to travel direction
      const angle = (Math.atan2(-(next[0] - prev[0]), next[1] - prev[1]) * 180) / Math.PI
      out.push({ path, mid: path[m], angle })
    }
    return out
  }, [placed])

  return (
    <MapContainer
      center={[20, 0]}
      zoom={2}
      scrollWheelZoom
      className="h-full w-full"
      worldCopyJump
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {legs.map((leg, i) => (
        <Polyline
          key={`leg-${i}`}
          positions={leg.path}
          pathOptions={{ color: '#0f766e', weight: 3, opacity: 0.8, dashArray: '6 8' }}
        />
      ))}
      {legs.map((leg, i) => (
        <Marker key={`arrow-${i}`} position={leg.mid} icon={arrowIcon(leg.angle)} interactive={false} />
      ))}

      {placed.map(({ d, lat, lng }, i) => (
        <Marker
          key={d.id}
          position={[lat, lng]}
          icon={pinIcon(i + 1, d.kind === 'layover' ? LAYOVER_COLOR : STOP_COLOR)}
        >
          <Popup>
            <strong>{d.place}</strong>
            {d.kind === 'layover' && <span style={{ color: LAYOVER_COLOR }}> · layover</span>}
            <br />
            {d.arriveISO ? formatDate(d.arriveISO, 'MMM d') : ''}
            {d.departISO && d.departISO !== d.arriveISO ? ` – ${formatDate(d.departISO, 'MMM d')}` : ''}
          </Popup>
        </Marker>
      ))}

      <FitBounds points={points} />
    </MapContainer>
  )
}
