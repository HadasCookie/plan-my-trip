// Lightweight geocoding via OpenStreetMap's free Nominatim service.
// One network call per place; callers cache the result (lat/lng) into the
// destination record so the map renders offline afterwards.
//
// Nominatim usage policy: max ~1 request/second, no heavy bulk use. The
// `geocodeMany` helper paces requests accordingly.

export interface GeoResult {
  lat: number
  lng: number
  displayName: string
}

/** Strip a label like "Cancún / Tulum", "Huacachina + Paracas" or "Lima, Peru" to one query. */
function cleanQuery(raw: string): string {
  const first = raw.split(/[/&+]/)[0].trim()
  return first || raw.trim()
}

export async function geocode(rawQuery: string): Promise<GeoResult | null> {
  const q = cleanQuery(rawQuery)
  if (!q) return null
  const url =
    'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(q)
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!res.ok) return null
    const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>
    if (!data.length) return null
    return {
      lat: parseFloat(data[0].lat),
      lng: parseFloat(data[0].lon),
      displayName: data[0].display_name,
    }
  } catch {
    return null
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Geocode several queries politely (sequential, ~1.1s apart). */
export async function geocodeMany(
  items: Array<{ id: string; query: string }>,
  onResult: (id: string, result: GeoResult | null) => void,
): Promise<void> {
  for (let i = 0; i < items.length; i++) {
    const { id, query } = items[i]
    const result = await geocode(query)
    onResult(id, result)
    if (i < items.length - 1) await sleep(1100)
  }
}
