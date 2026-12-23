import { bigint, bigserial, integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import type { FieldEvent, FieldJob, FieldTechnician } from '@/lib/fieldsync/contract'

/** One row (id = 1): the latest technician jobs an office browser published, and how far the office has applied phone events. */
export const fieldSyncState = pgTable('field_sync_state', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().default(new Date(0)),
  technicians: jsonb('technicians').$type<FieldTechnician[]>().notNull().default([]),
  jobs: jsonb('jobs').$type<FieldJob[]>().notNull().default([]),
  officeAppliedSeq: bigint('office_applied_seq', { mode: 'number' }).notNull().default(0),
  officeSeenAt: timestamp('office_seen_at', { withTimezone: true, mode: 'date' }),
  /** The office browser whose snapshot is currently published, and when its records were last edited. */
  sourceId: text('source_id'),
  sourceRev: bigint('source_rev', { mode: 'number' }).notNull().default(0),
})

/** What technicians did on Myttem Field, in arrival order. */
export const fieldSyncEvents = pgTable('field_sync_events', {
  seq: bigserial('seq', { mode: 'number' }).primaryKey(),
  id: text('id').notNull().unique(),
  jobId: text('job_id').notNull(),
  technicianId: text('technician_id').notNull(),
  event: jsonb('event').$type<FieldEvent>().notNull(),
  rejected: text('rejected'),
  receivedAt: timestamp('received_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
})
