'use client'
import { Smartphone } from 'lucide-react'
import type { Job } from '@/lib/types'
import { CHECKLISTS, PHOTO_SLOTS, missingForCompletion, type FieldKind } from '@/lib/fieldsync/contract'
import { toFieldJob } from '@/lib/fieldsync/office'
import { useStore } from '@/lib/store'

/** What the technician captured on Myttem Field for this job, as it arrives. */
export function FieldCapture({ job, kind }: { job: Job; kind: FieldKind }) {
  const customers = useStore(s => s.customers)
  const sites = useStore(s => s.sites)
  const jobTypes = useStore(s => s.jobTypes)
  const f = job.field
  if (!f) return null
  const checklist = CHECKLISTS[kind]
  const slots = PHOTO_SLOTS[kind]
  const missing = missingForCompletion(toFieldJob(job, { customers, sites, jobTypes }))
  const done = ['Completed', 'Invoiced', 'Closed'].includes(job.status)
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', margin: '8px 0 14px' }}>
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontWeight: 600 }}><Smartphone size={15} aria-hidden /> Captured on Myttem Field</p>
      <p className="muted" style={{ margin: '2px 0 10px' }}>
        {f.updatedAt ? `Last update ${new Date(f.updatedAt).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' })}. ` : ''}
        {done ? 'Job completed.' : missing.length ? `Still to capture: ${missing.join(', ')}.` : 'Ready for the technician to complete.'}
      </p>
      <ul className="plain-list">
        {checklist.map(c => <li key={c.id}>{f.checklist.includes(c.id) ? '✓' : '○'} {c.label}</li>)}
        <li>Photos: <strong>{f.photos.length} of {slots.length}</strong>{f.photos.length ? ` (${f.photos.join(', ')})` : ''}</li>
        {kind === 'assessment' && <li>Measurements: <strong>cable run {f.measurements.run || '—'} m, DB to charger {f.measurements.db || '—'} m, {f.measurements.supply}</strong></li>}
        {kind === 'installation' && <li>Charger serial: <strong>{f.serial || '—'}</strong>; company chop: <strong>{f.chop ? 'yes' : 'no'}</strong></li>}
        <li>Customer signature: <strong>{f.signedBy || 'not yet'}</strong></li>
        {f.notes && <li>Technician notes: <strong>{f.notes}</strong></li>}
      </ul>
    </div>
  )
}
