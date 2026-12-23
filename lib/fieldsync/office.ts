'use client'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import { useFieldStore } from '@/lib/store/field'
import { recordAssessment, evOnInstalled, principalCode, isInstallPhase } from '@/lib/ev'
import { getNow } from '@/lib/clock'
import type { AppState, Attachment, Job, JobType } from '@/lib/types'
import { effectiveRemarks, photoList, scopeValues } from './forms'
import { getForm } from './forms-config'
import { applyFieldEvent, CONTRACT_VERSION, emptyProgress, type FieldJob, type FieldKind, type FieldSnapshot, type StoredFieldEvent } from './contract'

/* Office side of the link with Myttem Field: turns office records into what phones see, and phone events into office records. */

export const kindOf = (t?: JobType, j?: Pick<Job, 'ev'>): FieldKind => j && isInstallPhase(j) ? 'installation' : t?.evKind === 'Assessment' ? 'assessment' : t?.evKind === 'Installation' ? 'installation' : t?.code === 'BRK' || /break/i.test(t?.name || '') ? 'breakdown' : 'service'

/** Jobs a phone should still be able to see. Invoiced and closed jobs leave the phone. */
const onPhone = (j: Job) => !!j.technicianId && !['Invoiced', 'Closed'].includes(j.status)

export function toFieldJob(j: Job, s: Pick<AppState, 'customers' | 'sites' | 'jobTypes'>): FieldJob {
  const c = s.customers.find(x => x.id === j.customerId)
  const site = s.sites.find(x => x.id === j.siteId)
  const t = s.jobTypes.find(x => x.id === j.jobTypeId)
  return {
    id: j.id, jobNo: j.jobNo, subject: j.subject, typeName: t?.name || 'Job', kind: kindOf(t, j), status: j.status, onHold: !!j.holdSince,
    customer: c?.name || 'Customer', contactName: c?.contact || '', contactPhone: j.contactPhone || c?.phone || '',
    siteName: site?.name || '', address: j.contactAddress || site?.address || '', area: site?.area || '', lat: site?.lat, lng: site?.lng,
    scheduledAt: j.scheduledAt, slaDue: j.slaDue, officeRemarks: j.remarks || '', technicianId: j.technicianId || '',
    startTime: j.startTime, endTime: j.endTime, completedAt: j.completedAt, field: j.field ?? emptyProgress(), version: 0,
    principal: j.ev ? principalCode(j.principalId) : undefined,
  }
}

export function buildSnapshot(s: AppState): Omit<FieldSnapshot, 'version' | 'updatedAt'> {
  const technicians = s.users.filter(u => u.role === 'technician' && u.active).map(u => ({ id: u.id, name: u.name }))
  const ids = new Set(technicians.map(t => t.id))
  return { contract: CONTRACT_VERSION, technicians, jobs: s.jobs.filter(j => onPhone(j) && ids.has(j.technicianId!)).map(j => toFieldJob(j, s)) }
}

const describe = (ev: StoredFieldEvent) => ({ start: 'started work', end: 'stopped the job timer', complete: 'completed the job', signature: `captured the customer signature (${ev.value})`, photo: `${ev.value === 'false' ? 'removed' : 'took'} photo "${ev.key}"`, chop: 'captured the company chop', checklist: `${ev.value === 'false' ? 'unticked' : 'ticked'} a checklist item`, measurements: 'updated measurements', serial: `recorded charger serial ${ev.value}`, notes: 'updated site notes', form: 'updated the installation form' }[ev.type])

/** Moves an EV case to Assessed from the assessment form stored on its job. Used when a phone completes the job and when the office submits the form on site. */
export function completeAssessmentFromForm(jobId: string): boolean {
  const job = useStore.getState().jobs.find(j => j.id === jobId)
  if (!job?.ev) return false
  const a = scopeValues(job.field?.form, 'assessment')
  const def = getForm(principalCode(job.principalId), 'assessment')
  const photos = def.sections.flatMap(s => s.fields).filter(x => x.type === 'photo').reduce((n, x) => n + photoList(a[x.id]).length, 0)
  return recordAssessment(job.id, { photos, measurements: `Cable length ${a.cableLen || '—'} m; phase ${a.phase || '—'}`, remarks: effectiveRemarks(def, a), checklist: { form: true } }, true).ok
}

/** Applies one phone event to the office records. Must stay synchronous so the cursor and the store move together. */
export function applyEventToOffice(ev: StoredFieldEvent) {
  const st = useStore.getState()
  const job = st.jobs.find(j => j.id === ev.jobId)
  const tech = st.users.find(u => u.id === ev.technicianId)?.name || 'Technician'
  const at = getNow().toISOString()

  if (ev.rejected) {
    useFieldStore.setState(s => s.conflicts.some(c => c.id === `fs-${ev.id}`) ? s : ({ conflicts: [...s.conflicts, { id: `fs-${ev.id}`, jobId: ev.jobId, detectedAt: ev.receivedAt, fields: [ev.type], status: 'Unresolved', deviceValues: { [ev.type]: ev.value ?? `${tech} ${describe(ev)}` }, serverValues: { [ev.type]: ev.rejected! } }] }))
    if (job) useStore.setState(s => ({ history: [...s.history, { id: crypto.randomUUID(), jobId: job.id, userId: ev.technicianId, event: 'Field update refused', comment: `${tech} ${describe(ev)} on Myttem Field. ${ev.rejected}`, at }] }))
    toast.warning(`Sync conflict on ${job?.jobNo || 'a job'}`, { description: ev.rejected })
    return
  }
  if (!job) return

  const next = applyFieldEvent(toFieldJob(job, st), ev)
  const patch: Partial<Job> = { field: next.field }
  const history: AppState['history'] = []
  let attachments = st.attachments
  const log = (event: string, comment?: string, from?: Job['status'], to?: Job['status']) => history.push({ id: crypto.randomUUID(), jobId: job.id, userId: ev.technicianId, event, comment, fromStatus: from, toStatus: to, at })

  switch (ev.type) {
    case 'start':
      if (next.status !== job.status) { patch.status = next.status; patch.startTime = next.startTime; log('Work started on site', `${tech} via Myttem Field`, job.status, next.status) }
      break
    case 'end': patch.endTime = next.endTime; log('Job timer stopped', `${tech} via Myttem Field`); break
    case 'photo': {
      const id = `fs-photo-${job.id}-${ev.key}`
      attachments = attachments.filter(a => a.id !== id)
      if (ev.value !== 'false') attachments = [...attachments, { id, jobId: job.id, kind: 'photo', name: ev.key || 'Photo', at } as Attachment]
      break
    }
    case 'signature': {
      const id = `fs-sign-${job.id}`
      attachments = [...attachments.filter(a => a.id !== id), { id, jobId: job.id, kind: 'signature', name: `Signed by ${ev.value}`, at }]
      log('Customer signed off', `${ev.value}, captured by ${tech}`)
      break
    }
    case 'chop': {
      const id = `fs-chop-${job.id}`
      attachments = attachments.filter(a => a.id !== id)
      if (ev.value !== 'false') attachments = [...attachments, { id, jobId: job.id, kind: 'chop', name: 'Company chop', at }]
      break
    }
  }

  useStore.setState(s => ({ jobs: s.jobs.map(j => j.id === job.id ? { ...j, ...patch } : j), history: [...s.history, ...history], attachments }))

  if (ev.type === 'complete' && !['Completed', 'Invoiced', 'Closed'].includes(job.status)) {
    const f = next.field
    let done = false
    if (next.kind === 'assessment' && job.ev) {
      done = completeAssessmentFromForm(job.id)
    }
    if (!done) useStore.getState().completeJob(job.id)
    if (next.kind === 'installation') evOnInstalled(job.id)
    useStore.setState(s => ({ history: [...s.history, { id: crypto.randomUUID(), jobId: job.id, userId: ev.technicianId, event: 'Completed on Myttem Field', comment: f.notes || undefined, at }] }))
  }

  if (['start', 'complete', 'signature'].includes(ev.type)) toast.success(`${job.jobNo}: ${tech} ${describe(ev)}`, { description: 'From Myttem Field' })
}
