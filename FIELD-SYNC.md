# Link with Myttem Field (mobile app)

This office app and **myttem-field** (the technician mobile app) share live job data.

## Run both

```bash
# terminal 1: office app, http://localhost:3000
cd myttem-office && pnpm install && pnpm dev

# terminal 2: mobile app, http://localhost:3001
cd myttem-field && pnpm install && pnpm dev
```

Open the office app once. It publishes the technician list and their jobs. Then open the mobile app and sign in as a technician.
To test on a real phone on the same Wi‑Fi, open `http://<your-computer-ip>:3001`. By default the phone looks for the office on the same host at port 3000; you can change this under **Profile → Connection**.

## What flows where

| Office → phone (within ~5 s) | Phone → office (within ~3 s) |
|---|---|
| New or reassigned jobs | Job started (status → In Progress) |
| Rescheduling, address, remarks, contact changes | Checklist ticks, photos, measurements, charger serial |
| Hold / resume | Customer signature, company chop, technician notes |
| Office completing, invoicing or closing a job | Job completed → job sheet generated (EV assessments go through the EV workflow and generate the TAF; installations mark the EV case Installed) |

The phone flags jobs the office changed with an "Updated by office" or "New by office" badge.
If the phone sends work for a job the office has since reassigned, put on hold or closed, the office refuses it. The refusal shows on the phone's Sync screen, in the office **Sync conflicts** page and in the job history.

## How it works

- `lib/fieldsync/contract.ts`: types and rules shared with the mobile app. The mobile app has an identical copy at `lib/contract.ts`. Keep the two in step.
- `app/api/field/*`: `GET jobs`, `POST events` (used by the phone), and `PUT snapshot` and `GET events` (used by this app).
- `components/field-sync-bridge.tsx` (mounted in `app/layout.tsx`): publishes office changes and applies phone events to the store.
- `lib/fieldsync/office.ts`: maps office jobs to phone jobs, and turns phone events into office records.
- `components/field-capture.tsx`: the "Captured on Myttem Field" panel on the job's Checklist & Evidence tab.

## Limits to know

- This app keeps its records in the browser, as before. Phone updates are applied when an office browser has the app open. Until then they wait on the server, and the phone still shows its own work.
- The server copy is held in memory and saved to `.data/field-sync.json` (set `FIELD_SYNC_FILE` to move it). This works for a single server (`pnpm dev`/`pnpm start`, a VPS). On serverless hosting with several instances, such as Vercel, replace `load()`/`save()` in `lib/fieldsync/server.ts` with a database.
- Security: set `FIELD_SYNC_KEY` on the server and enter the same key in the phone's Profile. Also set `NEXT_PUBLIC_FIELD_SYNC_KEY` for this app's own calls. `FIELD_ALLOWED_ORIGINS` limits which sites may call the API (default: any). The PIN on the phone is still a demo.
