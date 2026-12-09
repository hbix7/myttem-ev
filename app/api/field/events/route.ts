import { addEvents, eventsAfter, jobsFor } from '@/lib/fieldsync/server'
import { json, preflight, unauthorised } from '@/lib/fieldsync/http'
import type { FieldEvent } from '@/lib/fieldsync/contract'

export const dynamic = 'force-dynamic'

const TYPES = new Set(['start', 'checklist', 'photo', 'measurements', 'serial', 'signature', 'chop', 'notes', 'form', 'end', 'complete'])
const valid = (e: Partial<FieldEvent>): e is FieldEvent => typeof e?.id === 'string' && typeof e.jobId === 'string' && typeof e.technicianId === 'string' && TYPES.has(String(e.type)) && typeof e.at === 'string' && (e.value === undefined || (typeof e.value === 'string' && e.value.length <= 4000))

/** Myttem Field sends what the technician did. Returns a result per event and the technician's jobs after applying them. */
export async function POST(req: Request) {
  const denied = unauthorised(req); if (denied) return denied
  const body = await req.json().catch(() => null) as { events?: Partial<FieldEvent>[]; technicianId?: string } | null
  const events = Array.isArray(body?.events) ? body!.events.slice(0, 500) : []
  if (!events.every(valid)) return json(req, { error: 'Bad event in batch' }, 400)
  const results = await addEvents(events as FieldEvent[])
  return json(req, { results, snapshot: await jobsFor(body?.technicianId || (events[0] as FieldEvent | undefined)?.technicianId || null) })
}

/** The office app pulls events it has not applied yet (?after=seq). */
export async function GET(req: Request) {
  const denied = unauthorised(req); if (denied) return denied
  const after = Number(new URL(req.url).searchParams.get('after') || 0)
  return json(req, await eventsAfter(Number.isFinite(after) ? after : 0))
}

export const OPTIONS = preflight
