# Falcon Fleet — UAE car rental operations (demo)

A demo-ready fleet, rentals and telematics dashboard for a UAE car rental agency. All data is mock and simulated in real time on the client, with no backend or API keys.

## Run

```bash
npm install && npm run dev
```

Open http://localhost:3000.

## Rebrand

Change the name, manager and support phone in `lib/config.ts` (`BRAND`). Simulation timings (tick, idle threshold, fine rules, VAT) live in `SIM_CONFIG` in the same file.

## 60-second demo script: overdue + idle → disable

1. **Overview** loads with a short skeleton. Point out the hero "Vehicles on the road" gauge, weekly revenue (toggle Sat–Fri / Mon–Sun) and the live activity feed.
2. Scroll to **Overdue & Idle — Action required** (crimson glow). Two vehicles are already listed: the black **Range Rover Sport `N 53729`** (Dmitri Volkov, due 2h 14m ago, ignition off for 11 min on Jumeirah Beach Road near La Mer) and the Sharjah **Camry `3 / 41027`**, immobilised yesterday after the customer stopped answering. Overdue and idle timers tick live. Within ~35 seconds a Kia Seltos parked at Dubai Marina Walk crosses the 5-minute idle mark and slides in.
3. On the **Range Rover Sport**, click **Disable vehicle (immobilise)**. Show the safety checks (stationary, ignition off, idle ≥ 5 min, rental expired), the customer SMS notice and the reason dropdown.
4. Type the plate number, or press and hold the button for 2 seconds. Watch *Sending command → Awaiting telematics ACK → Immobiliser engaged*.
5. The card now shows a lock and "Restart locked — agency authorisation required". The **Immobiliser audit log** on the right records who, when and why.
6. Click **Re-enable** (on the Range Rover or the Camry), enter any 4-digit manager PIN, and authorise. The audit log records the release.
7. Optional: open **Demo** (bottom-right) and click **Force overdue + idle** to add a new card instantly, **Force a new fine** for a toast and a highlighted row, or switch to **20x** to speed time up.

Other seeded stories: the VIP **G63 AMG `A 8821`** heading to Abu Dhabi on Sheikh Zayed Road with a fresh AED 700 speeding fine; the **Land Cruiser `10 / 48213`** on E44 to Hatta (yesterday's trip shows a 42-minute stop at Hatta Dam); the **Tesla `K 7731`** due at DXB Terminal 3 in 1h 30m on 34% charge; the **Nissan Patrol `R 20964`** with an expired IDP; and the RAK **Tucson `D 61385`** with unpaid parking and fuel charges. All data is simulated and relative to the moment the page opens.

Then open **Rentals** (expand a row for documents, itemised fines, payments and live location) and click any plate to open the **vehicle page**, which has the live map, follow mode, trip history and trip playback.

## Structure

```
app/                    routes: / (overview), /rentals, /vehicles, /vehicles/[id]
components/
  ui/                   primitives: button, dialog, glow card, animated number, UAE plate, flags
  layout/               sidebar rail, top bar, mobile nav, command palette (Cmd/Ctrl+K), demo controls
  dashboard/            hero gauge, weekly revenue, revenue by vehicle, mix, activity, overdue & idle
  rentals/              TanStack table, live cells, documents, fines list, expanded row
  vehicles/             detail page, telemetry overlay, trip timeline + playback, immobiliser dialogs, audit log
  map/                  MapLibre FleetMap, live map (imperative marker, fading trail, 3D buildings), lazy mini map
lib/
  mock/                 seeded fleet, customers, rentals, fines, ledger, UAE routes, trip history
  simulation/           vehicle step engine, rental math (overdue penalty, VAT, balances)
  hooks/                derived selectors (fleet counts, weekly revenue, overdue + idle)
  config.ts, formatters.ts, geo.ts, random.ts, utils.ts
stores/                 Zustand: fleet simulation, UI, trip playback
types/                  domain models
```

## Notes

- The simulation ticks every second. Vehicles follow pre-defined UAE polylines (Sheikh Zayed Road, E11, E84, Jumeirah Beach Road, Abu Dhabi Corniche, Hatta border route), stop at random, and accrue idle time.
- Overdue penalty: AED 150/hr after a 30-minute grace period, capped at 1.5x the daily rate per day. Salik is AED 4 per gate. A 5% VAT line is shown.
- Random Salik, speeding and parking fines arrive every 20–40 seconds; payments every 35–60 seconds.
- The seed is fixed, so **Reset demo** restores the same scenario relative to the current time.
- Maps: MapLibre GL + OpenFreeMap vector tiles (positron / liberty, no key), dark theme recoloured client-side. Falls back to OpenStreetMap raster tiles without WebGL.
