'use client'
import { useState } from 'react'
import { KIND_LABEL, SUBMITTED, formKey, isSubmitted, principalName, scopeValues, type FormKind, type Prefill, type PrincipalCode, type Values } from '@/lib/fieldsync/forms'
import { getForm } from '@/lib/fieldsync/forms-config'
import { FormFiller } from './form-filler'
import { FormSummary } from './form-summary'
import './forms.css'

interface Props {
  principal: PrincipalCode
  /** Which forms to offer. Assessment first, then installation. */
  kinds?: FormKind[]
  initialKind?: FormKind
  /** Everything captured for this job or draft, keys prefixed by form (see formKey). */
  values: Values
  /** An empty value removes the key. */
  onChange: (key: string, value: string) => void
  technicians?: string[]
  prefill?: Partial<Record<Prefill, string>>
  reference?: string
  readOnly?: boolean
}

const hhmm = () => new Date().toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })

/** The principal's Assessment Checklist and Installation Report: fill in, autosave, submit, print. */
export function PrincipalForms({ principal, kinds = ['assessment', 'installation'], initialKind, values, onChange, technicians = [], prefill = {}, reference, readOnly = false }: Props) {
  const [kind, setKind] = useState<FormKind>(initialKind && kinds.includes(initialKind) ? initialKind : kinds[0])
  const [savedAt, setSavedAt] = useState('')
  const def = getForm(principal, kind)
  const mine = scopeValues(values, kind)
  const submitted = isSubmitted(values, kind)

  const set = (id: string, v: string) => { onChange(formKey(kind, id), v); setSavedAt(hhmm()) }

  return (
    <div className="pf">
      {kinds.length > 1 && (
        <div className="pf-tabs pf-noprint" role="tablist" aria-label={`${principalName(principal)} forms`}>
          {kinds.map(k => (
            <button key={k} type="button" role="tab" id={`pf-tab-${k}`} aria-selected={kind === k} className="pf-tab" onClick={() => setKind(k)}>
              {KIND_LABEL[k]}{isSubmitted(values, k) && <small>Submitted</small>}
            </button>
          ))}
        </div>
      )}
      <div className="pf-status pf-noprint">
        <strong>{def.title}</strong>
        {!submitted && !readOnly && <span>{savedAt ? `Draft saved ${savedAt} on this device` : 'Changes save as you type'}</span>}
      </div>
      {submitted
        ? <FormSummary def={def} values={mine} brand={principal} reference={reference} onEdit={readOnly ? undefined : () => set(SUBMITTED, '')} />
        : <FormFiller key={def.id} def={def} values={mine} onChange={set} technicians={technicians} prefill={prefill} disabled={readOnly} onSubmit={() => set(SUBMITTED, new Date().toISOString())} />}
    </div>
  )
}
