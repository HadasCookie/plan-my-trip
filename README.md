# ✈️ Plan My Trip

A clean, intuitive trip planner that lives entirely in your browser. All your flights,
hotels, daily itineraries, places, links and budget for every trip — in one place.

Your data is saved **on your device** (browser localStorage). No account, no server,
works offline, fully private.

## Run it

```bash
npm install      # first time only
npm run dev      # start the app
```

Then open the URL it prints (default http://localhost:5173).

```bash
npm run build    # type-check + production build into dist/
npm run preview  # preview the production build
```

## Features

- **Trips home** — cards for every trip with a live countdown to your next one
- **Overview** — at-a-glance dashboard: countdown, next flight, budget bar, quick links
- **Flights** — multi-segment journeys with **connections & auto-calculated layovers**; long/overnight layovers prompt a one-tap "add a hotel" for that stop
- **Transport** — in-country trains, car rentals, boats and domestic flights (e.g. Lima → Cusco), each with a **to-book / booked** status
- **Route** — a structured multi-city itinerary (place + dates) shown on the dashboard and auto-tagged onto each itinerary day
- **Map** — your route plotted on an interactive map (Leaflet + OpenStreetMap) with directional arrows between stops; coordinates are geocoded once via Nominatim and cached locally
- **Stays** — hotels & rentals with check-in/out, confirmation, booking URL, cost
- **Itinerary** — every day of your trip, planned hour by hour with categories & costs
- **Places** — a wishlist of spots to visit, with map links and a "visited" toggle
- **Links** — important URLs (bookings, transit, guides, documents) grouped by type
- **Budget** — set a total, log expenses, see spent-vs-budget, per-person split, and a category breakdown
- **Checklist** — bookings to make (with deadlines + day-countdowns), open decisions, packing items, and pinned warning/rule alerts; open-to-do and deadline reminders surface on the dashboard
- **Export / Import** — back up any trip as a JSON file and re-import it later

## Tech

Vite · React · TypeScript · Tailwind CSS · React Router · Zustand (localStorage-persisted)

## Where your data lives

Everything is stored under the `plan-my-trip:v1` key in your browser's localStorage.
Clearing your browser data will erase it — use **Settings → Export** on a trip to keep a backup.
