import fs from 'node:fs'
import path from 'node:path'
import { applyFieldEvent, CONTRACT_VERSION, rejectReason, type EventResult, type FieldEvent, type FieldJob, type FieldSnapshot, type FieldTechnician, type StoredFieldEvent } from './contract'

/*
 * The hand-off point between the office app and Myttem Field.
 *
 * The office app keeps its records in the browser, so the server only holds:
 *   - the latest snapshot of technician jobs that an office browser pushed, and
 *   - the log of events the phones sent, until the office has applied them.
 * Events the office has not applied yet are laid over the snapshot when a phone asks for its jobs,
 * so a technician never sees their own work "undone" while the office catches up.
 *
 * State is kept in memory and copied to a JSON file (FIELD_SYNC_FILE, default .data/field-sync.json)
 * so it survives a restart of a single server. For a multi-instance deployment, replace load()/save()
 * with a database; nothing else needs to change.
 */

interface SyncState { version: number; updatedAt: string; technicians: FieldTechnician[]; jobs: FieldJob[]; events: StoredFieldEvent[]; seq: number; officeAppliedSeq: number; officeSeenAt?: string }

const FILE = process.env.FIELD_SYNC_FILE || path.join(process.cwd(), '.data', 'field-sync.json')
const MAX_EVENTS = 2000
const g = globalThis as unknown as { __fieldSync?: SyncState }

function load(): SyncState {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')) as SyncState } catch { return { version: 0, updatedAt: new Date(0).toISOString(), technicians: [], jobs: [], events: [], seq: 0, officeAppliedSeq: 0 } }
}
let timer: ReturnType<typeof setTimeout> | undefined
function save() {
  clearTimeout(timer)
  timer = setTimeout(() => { try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(state())) } catch { /* read-only file system: memory only */ } }, 200)
}
const state = () => (g.__fieldSync ??= load())

const strip = (j: FieldJob) => { const { version: _v, ...rest } = j; return JSON.stringify(rest) }

/** Jobs as a phone should see them: the office snapshot plus anything the office has not applied yet. */
function liveJobs(): FieldJob[] {
  const s = state()
  const pending = s.events.filter(e => e.seq > s.officeAppliedSeq && !e.rejected)
  if (!pending.length) return s.jobs
  return s.jobs.map(j => pending.filter(e => e.jobId === j.id).reduce(applyFieldEvent, j))
}

export function jobsFor(technicianId: string | null): FieldSnapshot & { officeOnline: boolean; pendingForOffice: number } {
  const s = state()
  const jobs = liveJobs().filter(j => !technicianId || j.technicianId === technicianId)
  const officeOnline = !!s.officeSeenAt && Date.now() - Date.parse(s.officeSeenAt) < 60_000
  return { contract: CONTRACT_VERSION, version: s.version, updatedAt: s.updatedAt, technicians: s.technicians, jobs, officeOnline, pendingForOffice: s.events.filter(e => e.seq > s.officeAppliedSeq && !e.rejected).length }
}

/** An office browser pushes what technicians should see. Versions are bumped only for jobs that really changed. */
export function putSnapshot(input: { technicians: FieldTechnician[]; jobs: FieldJob[]; appliedSeq: number }) {
  const s = state()
  const before = new Map(s.jobs.map(j => [j.id, j]))
  let changed = input.jobs.length !== s.jobs.length || JSON.stringify(input.technicians) !== JSON.stringify(s.technicians)
  const jobs = input.jobs.map(j => {
    const old = before.get(j.id)
    if (old && strip(old) === strip({ ...j, version: 0 })) return old
    changed = true
    return { ...j, version: (old?.version ?? 0) + 1 }
  })
  s.officeAppliedSeq = Math.max(s.officeAppliedSeq, Math.min(input.appliedSeq, s.seq))
  s.officeSeenAt = new Date().toISOString()
  if (changed) { s.jobs = jobs; s.technicians = input.technicians; s.version += 1; s.updatedAt = s.officeSeenAt }
  // Keep only events the office still needs, plus a short tail for the record.
  const keepFrom = s.events.findIndex(e => e.seq > s.officeAppliedSeq)
  if (s.events.length > MAX_EVENTS) s.events = s.events.slice(Math.min(keepFrom < 0 ? s.events.length : keepFrom, s.events.length - 200))
  save()
  return { version: s.version, officeAppliedSeq: s.officeAppliedSeq }
}

/** A phone sends what the technician did. Each event is checked against the current office copy. */
export function addEvents(events: FieldEvent[]): EventResult[] {
  const s = state()
  const results: EventResult[] = []
  for (const ev of events) {
    const dupe = s.events.find(e => e.id === ev.id)
    if (dupe) { results.push({ id: ev.id, seq: dupe.seq, ok: !dupe.rejected, reason: dupe.rejected }); continue }
    const job = liveJobs().find(j => j.id === ev.jobId)
    const reason = rejectReason(job, ev)
    const stored: StoredFieldEvent = { ...ev, seq: ++s.seq, receivedAt: new Date().toISOString(), rejected: reason }
    s.events.push(stored)
    results.push({ id: ev.id, seq: stored.seq, ok: !reason, reason })
  }
  if (events.length) { s.updatedAt = new Date().toISOString(); save() }
  return results
}

/** The office pulls events it has not applied yet (rejected ones included, so it can log them as conflicts). */
export function eventsAfter(seq: number): { events: StoredFieldEvent[]; seq: number } {
  const s = state()
  s.officeSeenAt = new Date().toISOString()
  return { events: s.events.filter(e => e.seq > seq), seq: s.seq }
}
