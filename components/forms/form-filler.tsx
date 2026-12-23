'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { OTHER_PREFIX, allFields, failedReadings, nowLocal, problemsText, todayLocal, validate, visible, type FormDef, type Prefill, type Values } from '@/lib/fieldsync/forms'
import { FieldControl, OtherItems, PricingPanel, RemarksField, type FieldCtx } from './form-fields'
import './forms.css'

interface Props {
  def: FormDef
  values: Values
  onChange: (id: string, value: string) => void
  technicians: string[]
  prefill: Partial<Record<Prefill, string>>
  disabled?: boolean
  onSubmit: () => void
}

/** Draws any form definition. All behaviour (reveals, pricing, validation) comes from the definition. */
export function FormFiller({ def, values: stored, onChange, technicians, prefill, disabled = false, onSubmit }: Props) {
  const [showErrors, setShowErrors] = useState(false)
  const filled = useRef('')

  // Before the job is started the form is read-only and nothing is stored yet, so show what the job already knows instead of empty boxes.
  const values = useMemo(() => {
    if (!disabled) return stored
    const shown = { ...stored }
    for (const f of allFields(def)) {
      if (shown[f.id]) continue
      const known = f.prefill ? prefill[f.prefill] : undefined
      if (known) {
        const options = f.optionsFrom === 'technicians' ? technicians : f.options
        shown[f.id] = options && f.type === 'select' && !options.includes(known) ? `${OTHER_PREFIX} ${known}` : known
      } else if (f.defaultToday) shown[f.id] = f.type === 'datetime' ? nowLocal() : todayLocal()
    }
    return shown
  }, [disabled, stored, def, prefill, technicians])

  // Fill what the job already knows, and today's date, once per form. Anything typed is left alone.
  useEffect(() => {
    if (disabled || filled.current === def.id) return
    filled.current = def.id
    for (const f of allFields(def)) {
      if (values[f.id]) continue
      const known = f.prefill ? prefill[f.prefill] : undefined
      if (known) {
        const options = f.optionsFrom === 'technicians' ? technicians : f.options
        onChange(f.id, options && f.type === 'select' && !options.includes(known) ? `${OTHER_PREFIX} ${known}` : known)
      } else if (f.defaultToday) onChange(f.id, f.type === 'datetime' ? nowLocal() : todayLocal())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id, disabled])

  const problems = useMemo(() => validate(def, values), [def, values])
  const failed = failedReadings(def, values)
  const errors = useMemo(() => (showErrors ? Object.fromEntries(problems.map(p => [p.id, p.message])) : {}), [showErrors, problems])
  const ctx: FieldCtx = { def, values, set: onChange, disabled, technicians, errors }

  const submit = () => {
    if (problems.length) {
      setShowErrors(true)
      requestAnimationFrame(() => document.querySelector(`[data-field="${problems[0].id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      return
    }
    onSubmit()
  }

  return (
    <div className="pf">
      {failed.length > 0 && (
        <div className="pf-warn" role="alert">
          {failed.map(f => <div key={f.id}>{f.rule?.message}</div>)}
          <div>Add a remark below before you submit.</div>
        </div>
      )}
      {def.sections.map(sec => {
        const fields = sec.fields.filter(f => visible(f, values, failed.length > 0))
        if (!fields.length && !sec.special) return null
        return (
          <section key={sec.id} className="pf-section" aria-labelledby={`pf-s-${sec.id}`}>
            <h3 id={`pf-s-${sec.id}`}>{sec.title}</h3>
            {sec.hint && <p className="pf-hint">{sec.hint}</p>}
            {sec.special === 'pricing' ? <PricingPanel ctx={ctx} /> : (
              <div className="pf-grid">
                {fields.map(f => f.autoCalc ? <RemarksField key={f.id} f={f} ctx={ctx} /> : <FieldControl key={f.id} f={f} ctx={ctx} />)}
                {sec.special === 'otherItems' && <OtherItems ctx={ctx} />}
              </div>
            )}
          </section>
        )
      })}
      {showErrors && problems.length > 0 && (
        <div className="pf-errors" role="alert">
          Fill in before you submit:
          <ul>{problemsText(problems).map(p => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      {!disabled && (
        <div className="pf-actions">
          <button type="button" className="pf-btn primary" onClick={submit}>Submit {def.kind === 'assessment' ? 'assessment' : 'installation report'}</button>
          <span className="pf-hint">{problems.length ? `${problems.length} thing${problems.length > 1 ? 's' : ''} still to fill in` : 'Ready to submit'}</span>
        </div>
      )}
    </div>
  )
}
