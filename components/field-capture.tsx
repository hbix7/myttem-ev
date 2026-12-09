'use client'
import { Smartphone } from 'lucide-react'
import type { Job } from '@/lib/types'
import { CHECKLISTS, PHOTO_SLOTS, fieldVisible, missingForCompletion, showValue, testKey, testResultKey, type FieldKind, type FieldProgress, type InstallFormTemplate } from '@/lib/fieldsync/contract'
import { toFieldJob } from '@/lib/fieldsync/office'
import { useStore } from '@/lib/store'
import { useInstallFormStore } from '@/lib/store/installforms'

function FormAnswers({ template, f }: { template: InstallFormTemplate; f: FieldProgress }) {
  const values = f.form || {}
  return (
    <div style={{ marginTop: 10 }}>
      <p style={{ margin: '0 0 4px', fontWeight: 600 }}>{template.name}</p>
      {template.sections.map(sec => (
        <details key={sec.id} open style={{ marginBottom: 6 }}>
          <summary style={{ cursor: 'pointer', fontSize: 13 }}>{sec.title}</summary>
          <ul className="plain-list">
            {sec.fields.filter(x => fieldVisible(x, values)).map(x => {
              const v = showValue(x, values)
              if (x.type === 'custom' && !v) return null
              return <li key={x.id}>{x.type === 'custom' ? <strong>{v}</strong> : <>{x.label}: <strong>{v}</strong></>}</li>
            })}
          </ul>
        </details>
      ))}
      <details open>
        <summary style={{ cursor: 'pointer', fontSize: 13 }}>Testing and commissioning</summary>
        <ul className="plain-list">
          {template.tests.map(t => {
            const result = values[testResultKey(t.id)]
            return <li key={t.id}>{t.label}: <strong>{values[testKey(t.id)] || 'not yet'}{result ? ` (${result}${t.result?.unit ? ` ${t.result.unit}` : ''})` : ''}</strong></li>
          })}
        </ul>
      </details>
    </div>
  )
}

/** What the technician captured on Myttem Field for this job, as it arrives. */
export function FieldCapture({ job, kind }: { job: Job; kind: FieldKind }) {
  const customers = useStore(s => s.customers)
  const sites = useStore(s => s.sites)
  const jobTypes = useStore(s => s.jobTypes)
  useInstallFormStore(s => s.templates)
  const f = job.field
  if (!f) return null
  const checklist = CHECKLISTS[kind]
  const slots = PHOTO_SLOTS[kind]
  const fieldJob = toFieldJob(job, { customers, sites, jobTypes })
  const template = fieldJob.installForm
  const missing = missingForCompletion(fieldJob)
  const done = ['Completed', 'Invoiced', 'Closed'].includes(job.status)
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', margin: '8px 0 14px' }}>
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontWeight: 600 }}><Smartphone size={15} aria-hidden /> Captured on Myttem Field</p>
      <p className="muted" style={{ margin: '2px 0 10px' }}>
        {f.updatedAt ? `Last update ${new Date(f.updatedAt).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' })}. ` : ''}
        {done ? 'Job completed.' : missing.length ? `Still to capture: ${missing.join(', ')}.` : 'Ready for the technician to complete.'}
      </p>
      <ul className="plain-list">
        {!template && checklist.map(c => <li key={c.id}>{f.checklist.includes(c.id) ? '✓' : '○'} {c.label}</li>)}
        <li>Photos: <strong>{f.photos.length} of {slots.length}</strong>{f.photos.length ? ` (${f.photos.join(', ')})` : ''}</li>
        {kind === 'assessment' && <li>Measurements: <strong>cable run {f.measurements.run || '—'} m, DB to charger {f.measurements.db || '—'} m, {f.measurements.supply}</strong></li>}
        {kind === 'installation' && !template && <li>Charger serial: <strong>{f.serial || '—'}</strong>; company chop: <strong>{f.chop ? 'yes' : 'no'}</strong></li>}
        {kind === 'installation' && template && <li>Company chop: <strong>{f.chop ? 'yes' : 'no'}</strong></li>}
        <li>Customer signature: <strong>{f.signedBy || 'not yet'}</strong></li>
        {f.notes && <li>Technician notes: <strong>{f.notes}</strong></li>}
      </ul>
      {template && <FormAnswers template={template} f={f} />}
    </div>
  )
}
