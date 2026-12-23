'use client'
import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import type { Job } from '@/lib/types'
import { CHECKLISTS, PHOTO_SLOTS, applyFieldEvent, emptyProgress, missingForCompletion, type FieldKind } from '@/lib/fieldsync/contract'
import { toast } from 'sonner'
import { KIND_LABEL, SUBMITTED, formKey, isSubmitted, scopeValues, type FormKind } from '@/lib/fieldsync/forms'
import { getForm } from '@/lib/fieldsync/forms-config'
import { completeAssessmentFromForm, toFieldJob } from '@/lib/fieldsync/office'
import { principalCode } from '@/lib/ev'
import { useStore } from '@/lib/store'
import { FormSummary } from '@/components/forms/form-summary'
import { PrincipalForms } from '@/components/forms/principal-forms'
import '@/components/forms/forms.css'

const FORM_KINDS: FormKind[] = ['assessment', 'installation']

/** What the technician captured on Myttem Field for this job, as it arrives. */
export function FieldCapture({ job, kind }: { job: Job; kind: FieldKind }) {
  const customers = useStore(s => s.customers)
  const sites = useStore(s => s.sites)
  const jobTypes = useStore(s => s.jobTypes)
  const [filling, setFilling] = useState(false)
  const f = job.field ?? emptyProgress()
  const fieldJob = toFieldJob(job, { customers, sites, jobTypes })
  const missing = missingForCompletion(fieldJob)
  const done = ['Completed', 'Invoiced', 'Closed'].includes(job.status)
  const editing = filling && !done
  const principal = fieldJob.principal ? principalCode(job.principalId) : undefined
  const formKind: FormKind | undefined = principal && (kind === 'assessment' || kind === 'installation') ? kind : undefined
  const record = (key: string, value: string) => useStore.setState(st => ({
    jobs: st.jobs.map(j => j.id !== job.id ? j : {
      ...j,
      field: applyFieldEvent(toFieldJob(j, st), { id: crypto.randomUUID(), jobId: j.id, technicianId: j.technicianId || '', type: 'form', key, value, baseVersion: 0, at: new Date().toISOString() }).field,
    }),
  }))
  const submitAssessment = (key: string, value: string) => {
    record(key, value)
    // Submitting the assessment on site moves the case to Assessed, the same as when a phone completes it.
    if (key === formKey('assessment', SUBMITTED) && value && kind === 'assessment' && job.ev?.status === 'Lead') {
      if (completeAssessmentFromForm(job.id)) toast.success('Assessment submitted. The quotation can now be prepared.')
    }
  }
  const checklist = CHECKLISTS[kind]
  const slots = PHOTO_SLOTS[kind]
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', margin: '8px 0 14px' }}>
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontWeight: 600 }}><Smartphone size={15} aria-hidden /> Captured on Myttem Field</p>
      <p className="muted" style={{ margin: '2px 0 10px' }}>
        {f.updatedAt ? `Last update ${new Date(f.updatedAt).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' })}. ` : ''}
        {done ? 'Job completed.' : missing.length ? `Still to capture: ${missing.join(', ')}.` : 'Ready for the technician to complete.'}
      </p>
      {formKind && principal ? (
        <>
          {!done && (
            <button type="button" className="btn" style={{ marginBottom: 10 }} onClick={() => setFilling(v => !v)}>
              {filling ? 'Close the form' : `Fill in ${KIND_LABEL[formKind]} on this site`}
            </button>
          )}
          {editing && (
            <PrincipalForms principal={principal} kinds={[formKind]} values={f.form || {}} reference={job.jobNo} onChange={submitAssessment}
              prefill={{ phone: job.contactPhone, address: job.contactAddress }} />
          )}
          {!editing && FORM_KINDS.filter(k => k === formKind || isSubmitted(f.form, k)).map(k => (
            <section key={k} style={{ marginBottom: 12 }}>
              <p style={{ margin: '0 0 6px', fontWeight: 600 }}>{KIND_LABEL[k]}</p>
              {isSubmitted(f.form, k)
                ? <FormSummary def={getForm(principal, k)} values={scopeValues(f.form, k)} brand={principal} reference={job.jobNo} />
                : Object.keys(scopeValues(f.form, k)).length > 0
                  ? <>
                      <p className="muted" style={{ margin: '0 0 6px' }}>Draft. Not submitted yet; this updates as the technician fills it in.</p>
                      <FormSummary def={getForm(principal, k)} values={scopeValues(f.form, k)} brand={principal} reference={job.jobNo} />
                    </>
                  : <p className="muted" style={{ margin: 0 }}>{done ? 'No form was captured for this job.' : 'Nothing entered yet. The technician has not started the form.'}</p>}
            </section>
          ))}
          {f.notes && <p style={{ margin: 0 }}>Technician notes: <strong>{f.notes}</strong></p>}
        </>
      ) : (
        <ul className="plain-list">
          {checklist.map(c => <li key={c.id}>{f.checklist.includes(c.id) ? '✓' : '○'} {c.label}</li>)}
          <li>Photos: <strong>{f.photos.length} of {slots.length}</strong>{f.photos.length ? ` (${f.photos.join(', ')})` : ''}</li>
          {kind === 'installation' && <li>Charger serial: <strong>{f.serial || '—'}</strong>; company chop: <strong>{f.chop ? 'yes' : 'no'}</strong></li>}
          <li>Customer signature: <strong>{f.signedBy || 'not yet'}</strong></li>
          {f.notes && <li>Technician notes: <strong>{f.notes}</strong></li>}
        </ul>
      )}
    </div>
  )
}
