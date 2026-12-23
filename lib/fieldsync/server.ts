import { and, asc, eq, gt, inArray, isNull, lte, max, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { fieldSyncEvents, fieldSyncState } from '@/lib/db/schema'
import { applyFieldEvent, CONTRACT_VERSION, rejectReason, type EventResult, type FieldEvent, type FieldJob, type FieldSnapshot, type FieldTechnician, type StoredFieldEvent } from './contract'

/*
 * The hand-off point between the office app and Myttem Field, stored in Neon Postgres.
 *
 * The office app keeps its records in the browser, so the server only holds:
 *   - field_sync_state: the latest snapshot of technician jobs that an office browser pushed, and
 *   - field_sync_events: the log of events the phones sent, until the office has applied them.
 * Events the office has not applied yet are laid over the snapshot when a phone asks for its jobs,
 * so a technician never sees their own work "undone" while the office catches up.
 *
 * Writers lock the single state row, so events get their sequence numbers (and commit) in order
 * even when several server instances handle requests at once.
 */

const STATE_ID = 1
const KEEP_EVENTS = 2000

type Db = typeof db
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Row = typeof fieldSyncEvents.$inferSelect

const toStored = (r: Row): StoredFieldEvent => ({ ...r.event, seq: r.seq, receivedAt: r.receivedAt.toISOString(), rejected: r.rejected ?? undefined })
const strip = (j: FieldJob) => { const { version: _v, ...rest } = j; return JSON.stringify(rest) }

async function lockState(tx: Tx) {
  await tx.insert(fieldSyncState).values({ id: STATE_ID }).onConflictDoNothing()
  const [s] = await tx.select().from(fieldSyncState).where(eq(fieldSyncState.id, STATE_ID)).for('update')
  return s
}

async function readState(q: Db | Tx = db) {
  const [s] = await q.select().from(fieldSyncState).where(eq(fieldSyncState.id, STATE_ID))
  return s ?? { id: STATE_ID, version: 0, updatedAt: new Date(0), technicians: [], jobs: [], officeAppliedSeq: 0, officeSeenAt: null, sourceId: null, sourceRev: 0 }
}

const pendingEvents = (q: Db | Tx, appliedSeq: number, jobIds?: string[]) =>
  q.select().from(fieldSyncEvents)
    .where(and(gt(fieldSyncEvents.seq, appliedSeq), isNull(fieldSyncEvents.rejected), jobIds ? inArray(fieldSyncEvents.jobId, jobIds) : undefined))
    .orderBy(asc(fieldSyncEvents.seq))

/** Jobs as a phone should see them: the office snapshot plus anything the office has not applied yet. */
const overlay = (jobs: FieldJob[], pending: StoredFieldEvent[]) =>
  pending.length ? jobs.map(j => pending.filter(e => e.jobId === j.id).reduce(applyFieldEvent, j)) : jobs

export async function jobsFor(technicianId: string | null): Promise<FieldSnapshot & { officeOnline: boolean; pendingForOffice: number }> {
  const s = await readState()
  const mine = s.jobs.filter(j => !technicianId || j.technicianId === technicianId)
  const [pending, [{ count }]] = await Promise.all([
    mine.length ? pendingEvents(db, s.officeAppliedSeq, mine.map(j => j.id)) : Promise.resolve([] as Row[]),
    db.select({ count: sql<number>`count(*)::int` }).from(fieldSyncEvents).where(and(gt(fieldSyncEvents.seq, s.officeAppliedSeq), isNull(fieldSyncEvents.rejected))),
  ])
  const officeOnline = !!s.officeSeenAt && Date.now() - s.officeSeenAt.getTime() < 60_000
  return { contract: CONTRACT_VERSION, version: s.version, updatedAt: s.updatedAt.toISOString(), technicians: s.technicians, jobs: overlay(mine, pending.map(toStored)), officeOnline, pendingForOffice: count }
}

const SOURCE_STALE_MS = 60_000

/**
 * An office browser pushes what technicians should see. Versions are bumped only for jobs that really changed.
 * Every office browser has its own records, so only one of them may publish at a time: the one whose records
 * were edited most recently. A browser that is not the publisher is ignored until it edits something, or until
 * the publisher has been silent for a minute.
 */
export async function putSnapshot(input: { technicians: FieldTechnician[]; jobs: FieldJob[]; appliedSeq: number; sourceId: string; sourceRev: number }) {
  return db.transaction(async tx => {
    const s = await lockState(tx)
    const silent = !s.officeSeenAt || Date.now() - s.officeSeenAt.getTime() > SOURCE_STALE_MS
    const accepted = !s.sourceId || s.sourceId === input.sourceId || input.sourceRev > s.sourceRev || silent
    if (!accepted) return { accepted: false as const, version: s.version, officeAppliedSeq: s.officeAppliedSeq }
    const [{ top }] = await tx.select({ top: max(fieldSyncEvents.seq) }).from(fieldSyncEvents)
    const lastSeq = Number(top ?? 0)
    const before = new Map(s.jobs.map(j => [j.id, j]))
    let changed = input.jobs.length !== s.jobs.length || JSON.stringify(input.technicians) !== JSON.stringify(s.technicians)
    const jobs = input.jobs.map(j => {
      const old = before.get(j.id)
      if (old && strip(old) === strip({ ...j, version: 0 })) return old
      changed = true
      return { ...j, version: (old?.version ?? 0) + 1 }
    })
    const now = new Date()
    const officeAppliedSeq = Math.max(s.officeAppliedSeq, Math.min(input.appliedSeq, lastSeq))
    const version = changed ? s.version + 1 : s.version
    await tx.update(fieldSyncState)
      .set({ officeAppliedSeq, officeSeenAt: now, sourceId: input.sourceId, sourceRev: Math.max(input.sourceRev, s.sourceId === input.sourceId ? s.sourceRev : 0), ...(changed ? { jobs, technicians: input.technicians, version, updatedAt: now } : {}) })
      .where(eq(fieldSyncState.id, STATE_ID))
    // Keep events the office still needs, plus a tail for the record.
    const trimTo = Math.min(officeAppliedSeq, lastSeq - KEEP_EVENTS)
    if (trimTo > 0) await tx.delete(fieldSyncEvents).where(lte(fieldSyncEvents.seq, trimTo))
    return { accepted: true as const, version, officeAppliedSeq }
  })
}

/** A phone sends what the technician did. Each event is checked against the current office copy. */
export async function addEvents(events: FieldEvent[]): Promise<EventResult[]> {
  if (!events.length) return []
  return db.transaction(async tx => {
    const s = await lockState(tx)
    const ids = [...new Set(events.map(e => e.id))]
    const seen = new Map((await tx.select().from(fieldSyncEvents).where(inArray(fieldSyncEvents.id, ids))).map(r => [r.id, r]))
    const jobIds = [...new Set(events.map(e => e.jobId))]
    const pending = (await pendingEvents(tx, s.officeAppliedSeq, jobIds)).map(toStored)
    const results: EventResult[] = []
    for (const ev of events) {
      const dupe = seen.get(ev.id)
      if (dupe) { results.push({ id: ev.id, seq: dupe.seq, ok: !dupe.rejected, reason: dupe.rejected ?? undefined }); continue }
      const job = overlay(s.jobs.filter(j => j.id === ev.jobId), pending)[0]
      const reason = rejectReason(job, ev)
      const [row] = await tx.insert(fieldSyncEvents)
        .values({ id: ev.id, jobId: ev.jobId, technicianId: ev.technicianId, event: ev, rejected: reason ?? null })
        .returning()
      seen.set(row.id, row)
      if (!reason) pending.push(toStored(row))
      results.push({ id: ev.id, seq: row.seq, ok: !reason, reason })
    }
    await tx.update(fieldSyncState).set({ updatedAt: new Date() }).where(eq(fieldSyncState.id, STATE_ID))
    return results
  })
}

/** The office pulls events it has not applied yet (rejected ones included, so it can log them as conflicts). */
export async function eventsAfter(seq: number): Promise<{ events: StoredFieldEvent[]; seq: number }> {
  await db.insert(fieldSyncState).values({ id: STATE_ID, officeSeenAt: new Date() })
    .onConflictDoUpdate({ target: fieldSyncState.id, set: { officeSeenAt: new Date() } })
  const [rows, [{ top }]] = await Promise.all([
    db.select().from(fieldSyncEvents).where(gt(fieldSyncEvents.seq, seq)).orderBy(asc(fieldSyncEvents.seq)).limit(KEEP_EVENTS),
    db.select({ top: max(fieldSyncEvents.seq) }).from(fieldSyncEvents),
  ])
  const events = rows.map(toStored)
  // When the batch is capped, report the last seq returned so the office comes back for the rest.
  const last = rows.length === KEEP_EVENTS ? rows[rows.length - 1].seq : Number(top ?? 0)
  return { events, seq: Math.max(last, events.at(-1)?.seq ?? 0) }
}
