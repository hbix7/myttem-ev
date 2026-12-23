/**
 * Myttem field sync contract.
 *
 * This file is shared word for word between the office app (myttem-office/lib/fieldsync/contract.ts)
 * and the mobile app (myttem-field/lib/contract.ts). If you change one, copy it to the other.
 * It has no imports so it can live in either project.
 */

export const CONTRACT_VERSION = 1

export type FieldKind = 'assessment' | 'installation' | 'service' | 'breakdown'
export type FieldStatus = 'Created' | 'Assigned' | 'In Progress' | 'Completed' | 'Invoiced' | 'Closed'

export interface FieldMeasurements { run: string; db: string; supply: 'Single-phase' | 'Three-phase' }

/** What the technician has captured on site. Lives on the office job as `job.field`. */
export interface FieldProgress {
  checklist: string[]
  photos: string[]
  measurements: FieldMeasurements
  serial: string
  signedBy: string
  chop: boolean
  notes: string
  /** Answers to the principal's assessment and installation forms. Keys are prefixed `a.` or `i.` (see lib/fieldsync/forms.ts). */
  form?: Record<string, string>
  updatedAt?: string
}

export interface FieldJob {
  id: string
  jobNo: string
  subject: string
  typeName: string
  kind: FieldKind
  status: FieldStatus
  onHold: boolean
  customer: string
  contactName: string
  contactPhone: string
  siteName: string
  address: string
  area: string
  lat?: number
  lng?: number
  scheduledAt?: string
  slaDue: string
  officeRemarks: string
  technicianId: string
  /** Principal code (UPE, ZEEKR, SANGITECH, PROTON, CHARGESINI) for EV jobs, which picks the forms. */
  principal?: string
  startTime?: string
  endTime?: string
  completedAt?: string
  field: FieldProgress
  /** Bumped by the server every time the office copy of this job changes. */
  version: number
}

export interface FieldTechnician { id: string; name: string }

export interface FieldSnapshot {
  contract: number
  version: number
  updatedAt: string
  technicians: FieldTechnician[]
  jobs: FieldJob[]
}

export type FieldEventType = 'start' | 'checklist' | 'photo' | 'measurements' | 'serial' | 'signature' | 'chop' | 'notes' | 'form' | 'end' | 'complete'

export interface FieldEvent {
  /** Made on the device; the server ignores an id it has already seen. */
  id: string
  jobId: string
  technicianId: string
  type: FieldEventType
  /** checklist: item id; photo: slot name */
  key?: string
  /** checklist/photo/chop: 'true' | 'false'; serial/notes/signature: the text; measurements: JSON */
  value?: string
  /** The job version the technician was looking at when this was made. */
  baseVersion: number
  at: string
}

export interface StoredFieldEvent extends FieldEvent {
  seq: number
  receivedAt: string
  rejected?: string
}

export interface EventResult { id: string; seq?: number; ok: boolean; reason?: string }

export const emptyProgress = (): FieldProgress => ({ checklist: [], photos: [], measurements: { run: '', db: '', supply: 'Single-phase' }, serial: '', signedBy: '', chop: false, notes: '', form: {} })

export const CHECKLISTS: Record<FieldKind, { id: string; label: string }[]> = {
  installation: [
    { id: 'power', label: 'Power supply and isolator checked' },
    { id: 'load', label: 'Load and cable route assessed' },
    { id: 'safety', label: 'Safety labels and protection fitted' },
    { id: 'test', label: 'Functional test completed' },
  ],
  service: [
    { id: 'isolate', label: 'Equipment isolated and locked out' },
    { id: 'inspect', label: 'Visual inspection and terminations tightened' },
    { id: 'clean', label: 'Panel cleaned and ventilation checked' },
    { id: 'test', label: 'Readings recorded and system restored' },
  ],
  breakdown: [
    { id: 'isolate', label: 'Area made safe and supply isolated' },
    { id: 'diagnose', label: 'Fault located and cause identified' },
    { id: 'repair', label: 'Repair or part replacement done' },
    { id: 'test', label: 'Supply restored and tested' },
  ],
  assessment: [],
}

export const PHOTO_SLOTS: Record<FieldKind, string[]> = {
  assessment: ['DB board', 'Meter', 'Cable route', 'Parking bay', 'Charger wall', 'Other'],
  installation: ['Before · panel', 'Before · cable route', 'After · charger', 'After · labels'],
  service: ['Before · panel', 'After · panel'],
  breakdown: ['Fault found', 'After repair'],
}

/** What still blocks the technician from completing the job. Empty means ready. */
export function missingForCompletion(job: FieldJob): string[] {
  const f = job.field
  const out: string[] = []
  if (job.kind === 'assessment' || job.kind === 'installation') {
    // The principal's form holds the readings, photos and both signatures, and is validated when it is submitted.
    const done = f.form?.[`${job.kind === 'assessment' ? 'a' : 'i'}._submittedAt`]
    return done ? [] : [job.kind === 'assessment' ? 'assessment checklist' : 'installation report']
  }
  const shots = PHOTO_SLOTS[job.kind].filter(s => !f.photos.includes(s)).length
  if (shots) out.push(`${shots} photo${shots > 1 ? 's' : ''}`)
  const left = CHECKLISTS[job.kind].filter(c => !f.checklist.includes(c.id)).length
  if (left) out.push(`${left} checklist item${left > 1 ? 's' : ''}`)
  if (!f.signedBy.trim()) out.push('customer signature')
  return out
}

const toggle = (list: string[], key: string, on: boolean) => on ? (list.includes(key) ? list : [...list, key]) : list.filter(x => x !== key)

/** Applies one technician event to a job. Used by the phone (optimistic update) and the server (until the office applies it). */
export function applyFieldEvent(job: FieldJob, ev: FieldEvent): FieldJob {
  const f = { ...job.field, measurements: { ...job.field.measurements }, form: { ...(job.field.form || {}) }, updatedAt: ev.at }
  const next: FieldJob = { ...job, field: f }
  switch (ev.type) {
    case 'start': if (['Created', 'Assigned'].includes(job.status)) { next.status = 'In Progress'; next.startTime = job.startTime ?? ev.at } break
    case 'checklist': f.checklist = toggle(f.checklist, ev.key || '', ev.value !== 'false'); break
    case 'photo': f.photos = toggle(f.photos, ev.key || '', ev.value !== 'false'); break
    case 'measurements': try { f.measurements = { ...f.measurements, ...JSON.parse(ev.value || '{}') } } catch { /* ignore bad payload */ } break
    case 'serial': f.serial = ev.value || ''; break
    case 'signature': f.signedBy = ev.value || ''; break
    case 'chop': f.chop = ev.value !== 'false'; break
    case 'notes': f.notes = ev.value || ''; break
    case 'form': {
      const key = ev.key || ''
      if (!key) break
      if (ev.value) f.form[key] = ev.value; else delete f.form[key]
      if (key === 'serial') f.serial = ev.value || ''
      break
    }
    case 'end': next.endTime = ev.at; break
    case 'complete': next.status = 'Completed'; next.completedAt = ev.at; next.endTime = job.endTime ?? ev.at; break
  }
  return next
}

/** Why the office would refuse this event, or undefined if it is fine. */
export function rejectReason(job: FieldJob | undefined, ev: FieldEvent): string | undefined {
  if (!job) return 'This job is no longer on the office system.'
  if (job.technicianId !== ev.technicianId) return 'The office reassigned this job to another technician.'
  if (['Invoiced', 'Closed'].includes(job.status)) return `The office has already ${job.status.toLowerCase()} this job.`
  if (job.status === 'Completed' && ev.type !== 'complete') return 'The office has already completed this job.'
  if (job.onHold && ['start', 'complete'].includes(ev.type)) return 'The office put this job on hold.'
  return undefined
}

/** Two events that only differ in value: the later one replaces the earlier one in an offline queue. */
export const sameSlot = (a: FieldEvent, b: FieldEvent) => a.jobId === b.jobId && a.type === b.type && (a.key || '') === (b.key || '') && !['start', 'end', 'complete'].includes(a.type)
