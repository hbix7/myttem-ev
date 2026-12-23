'use client'
import { useState } from 'react'
import { CLEARED, OTHER_PREFIX, computePricing, defaultQty, effectiveRemarks, formatMoney, isOtherValue, isTicked, num, qtyOverridden, qtyText, rateOf, readingFails, type FormDef, type FormField, type Values } from '@/lib/fieldsync/forms'
import { SignaturePad } from './signature-pad'
import { PhotoField } from './photo-field'
import './forms.css'

export interface FieldCtx {
  def: FormDef
  values: Values
  set: (id: string, value: string) => void
  disabled: boolean
  technicians: string[]
  errors: Record<string, string>
}

const WIDE: FormField['type'][] = ['textarea', 'signature', 'photo', 'scope']

function Choices({ f, ctx, mode }: { f: FormField; ctx: FieldCtx; mode: 'radio' | 'select' }) {
  const { values, set, disabled } = ctx
  const value = values[f.id] || ''
  const options = f.optionsFrom === 'technicians' ? ctx.technicians : f.options || []
  const other = isOtherValue(value)
  const otherText = other ? value.slice(OTHER_PREFIX.length).trimStart() : ''
  const otherInput = other && (
    <input type="text" disabled={disabled} aria-label={`${f.label}, other value`} value={otherText} placeholder="Type the value" onChange={e => set(f.id, e.target.value ? `${OTHER_PREFIX} ${e.target.value}` : OTHER_PREFIX)} />
  )
  if (mode === 'select') {
    return (
      <>
        <select id={`pf-${f.id}`} disabled={disabled} value={other ? '__other' : value} onChange={e => set(f.id, e.target.value === '__other' ? OTHER_PREFIX : e.target.value)}>
          <option value="">Select…</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
          {f.allowOther && <option value="__other">Other…</option>}
        </select>
        {otherInput}
      </>
    )
  }
  return (
    <>
      <div className="pf-chips" role="radiogroup" aria-label={f.label}>
        {options.map(o => <button key={o} type="button" role="radio" aria-checked={value === o} disabled={disabled} className="pf-chip" onClick={() => set(f.id, value === o ? '' : o)}>{o}</button>)}
        {f.allowOther && <button type="button" role="radio" aria-checked={other} disabled={disabled} className="pf-chip" onClick={() => set(f.id, other ? '' : OTHER_PREFIX)}>Others</button>}
      </div>
      {otherInput}
    </>
  )
}

function ScopeRow({ f, ctx }: { f: FormField; ctx: FieldCtx }) {
  const { values, set, disabled, def } = ctx
  const on = isTicked(f, values)
  const priced = !!def.pricing
  const len = num(values.cableLen) ?? 0
  const def0 = defaultQty(f, len)
  const toggle = (v: boolean) => { set(f.id, v ? '1' : ''); if (!v) { set(`${f.id}.qty`, ''); set(`${f.id}.rate`, '') } }
  const err = ctx.errors[f.id]
  return (
    <div className={`pf-scope ${err ? 'pf-invalid' : ''}`} data-on={on} data-field={f.id}>
      <div className="pf-scope-top">
        <label className="pf-check"><input type="checkbox" disabled={disabled} checked={on} onChange={e => toggle(e.target.checked)} /><span>{f.label}</span></label>
        {priced && f.rate !== undefined && <span className="pf-rate">RM{f.rate.toLocaleString('en-MY')}/{f.qtyUnit}</span>}
        {!on && <span className="pf-na">NA</span>}
      </div>
      {on && (
        <div className="pf-qty">
          <label className="pf-label" htmlFor={`pf-${f.id}-qty`}>Quantity</label>
          <input id={`pf-${f.id}-qty`} type="text" inputMode="decimal" disabled={disabled} value={qtyText(f, values)} onChange={e => set(`${f.id}.qty`, e.target.value === '' ? CLEARED : e.target.value)} />
          <span>{f.qtyUnit}</span>
          {def0 !== null && qtyOverridden(f, values) && !disabled && <button type="button" className="pf-link" onClick={() => set(`${f.id}.qty`, '')}>Use {Math.round(def0 * 100) / 100} {f.qtyUnit}</button>}
          {priced && f.rate === undefined && (
            <>
              <label className="pf-label" htmlFor={`pf-${f.id}-rate`}>Rate (RM per {f.qtyUnit})</label>
              <input id={`pf-${f.id}-rate`} type="text" inputMode="decimal" disabled={disabled} value={values[`${f.id}.rate`] || ''} onChange={e => set(`${f.id}.rate`, e.target.value)} />
            </>
          )}
        </div>
      )}
      {err && <span className="pf-error">{err}</span>}
    </div>
  )
}

export function FieldControl({ f, ctx }: { f: FormField; ctx: FieldCtx }) {
  const { values, set, disabled } = ctx
  if (f.type === 'scope') return <ScopeRow f={f} ctx={ctx} />
  const value = values[f.id] || ''
  const err = ctx.errors[f.id]
  const fails = readingFails(f, values)
  const label = <span className="pf-label">{f.label}{f.required && <span className="pf-req" aria-hidden> *</span>}</span>
  const wrap = (body: React.ReactNode) => (
    <div className={`pf-field ${WIDE.includes(f.type) ? 'pf-wide' : ''} ${err ? 'pf-invalid' : ''}`} data-field={f.id}>
      {f.type === 'checkbox' ? null : <label htmlFor={`pf-${f.id}`} className="pf-label-wrap">{label}</label>}
      {body}
      {f.hint && <span className="pf-hint">{f.hint}</span>}
      {fails && <div className="pf-warn" role="alert">{f.rule?.message}. Check the reading and say what you found in the remark.</div>}
      {err && <span className="pf-error">{err}</span>}
    </div>
  )

  switch (f.type) {
    case 'checkbox':
      return wrap(<label className="pf-check"><input id={`pf-${f.id}`} type="checkbox" disabled={disabled} checked={value === '1'} onChange={e => set(f.id, e.target.checked ? '1' : '')} /><span>{f.label}</span></label>)
    case 'radio': return wrap(<Choices f={f} ctx={ctx} mode="radio" />)
    case 'select': return wrap(<Choices f={f} ctx={ctx} mode="select" />)
    case 'textarea': return wrap(<textarea id={`pf-${f.id}`} disabled={disabled} value={value} onChange={e => set(f.id, e.target.value)} />)
    case 'signature': return wrap(<SignaturePad label={f.label} value={value} disabled={disabled} onChange={v => set(f.id, v)} />)
    case 'photo': return wrap(<PhotoField label={f.label} value={value} disabled={disabled} onChange={v => set(f.id, v)} />)
    case 'date': return wrap(<input id={`pf-${f.id}`} type="date" disabled={disabled} value={value} onChange={e => set(f.id, e.target.value)} />)
    case 'datetime': return wrap(<input id={`pf-${f.id}`} type="datetime-local" disabled={disabled} value={value} onChange={e => set(f.id, e.target.value)} />)
    case 'email': return wrap(<input id={`pf-${f.id}`} type="email" disabled={disabled} value={value} onChange={e => set(f.id, e.target.value)} />)
    case 'phone': return wrap(<input id={`pf-${f.id}`} type="tel" disabled={disabled} value={value} onChange={e => set(f.id, e.target.value)} />)
    case 'number': return wrap(<input id={`pf-${f.id}`} type="text" inputMode="decimal" disabled={disabled} value={value} onChange={e => set(f.id, e.target.value)} />)
    default: {
      const list = f.suggestions ? `pf-${f.id}-list` : undefined
      return wrap(
        <>
          <input id={`pf-${f.id}`} type="text" list={list} disabled={disabled} value={value} placeholder={f.placeholder} onChange={e => set(f.id, e.target.value)} />
          {list && <datalist id={list}>{f.suggestions!.map(s => <option key={s} value={s} />)}</datalist>}
        </>,
      )
    }
  }
}

/** Repeatable description and price rows for items the standard list does not cover. */
export function OtherItems({ ctx }: { ctx: FieldCtx }) {
  const { values, set, disabled } = ctx
  const used = Array.from({ length: 20 }, (_, i) => i).filter(i => values[`other.${i}.desc`] || values[`other.${i}.price`]).pop()
  const [rows, setRows] = useState(Math.max(1, (used ?? -1) + 1))
  return (
    <div className="pf-field pf-wide" data-field="other">
      <span className="pf-label">Other items</span>
      {Array.from({ length: Math.max(rows, (used ?? -1) + 1) }, (_, i) => (
        <div key={i} className="pf-grid">
          <input type="text" aria-label={`Other item ${i + 1} description`} placeholder="Description" disabled={disabled} value={values[`other.${i}.desc`] || ''} onChange={e => set(`other.${i}.desc`, e.target.value)} />
          <input type="text" inputMode="decimal" aria-label={`Other item ${i + 1} price in RM`} placeholder="Price (RM)" disabled={disabled} value={values[`other.${i}.price`] || ''} onChange={e => set(`other.${i}.price`, e.target.value)} />
        </div>
      ))}
      {!disabled && rows < 20 && <button type="button" className="pf-link" style={{ justifySelf: 'start' }} onClick={() => setRows(rows + 1)}>Add another item</button>}
    </div>
  )
}

/** Scope status, package, additional items, total and the manual override. */
export function PricingPanel({ ctx }: { ctx: FieldCtx }) {
  const { def, values, set, disabled } = ctx
  const r = computePricing(def, values)
  if (!r) return null
  const manualPackage = isOtherValue(values.power)
  return (
    <div className="pf-price" data-field="pricing">
      <span className={`pf-badge ${r.exceeded ? 'exceeded' : ''}`}>{r.exceeded ? 'Exceeded Standard Scope' : 'Within standard scope'}</span>
      {r.exceeded && <span className="pf-hint">Because: {r.reasons.join(', ')}</span>}
      {r.warnings.map(w => <p key={w} className="pf-warn soft" role="status">{w}</p>)}
      {manualPackage && (
        <div className={`pf-field ${ctx.errors.pkgManual ? 'pf-invalid' : ''}`} data-field="pkgManual">
          <label className="pf-label" htmlFor="pf-pkgManual">Package price (RM)</label>
          <input id="pf-pkgManual" type="text" inputMode="decimal" disabled={disabled} value={values.pkgManual || ''} onChange={e => set('pkgManual', e.target.value)} />
          <span className="pf-hint">No package rate is set for this charging power, so enter it.</span>
        </div>
      )}
      <table className="pf-table">
        <tbody>
          <tr><th>{r.packageLabel}</th><td className="num">{r.packageAmount === null ? '—' : formatMoney(r.packageAmount)}</td></tr>
          {r.lines.map(l => <tr key={l.id}><th>{l.label}<br /><span className="pf-hint">{l.qty} {l.unit} × {l.rate === null ? 'no rate' : formatMoney(l.rate)}{l.note ? `, ${l.note}` : ''}</span></th><td className="num">{formatMoney(l.amount)}</td></tr>)}
          {r.others.map((o, i) => <tr key={i}><th>{o.desc}</th><td className="num">{formatMoney(o.price)}</td></tr>)}
          {r.extras.map(e => <tr key={e.label}><th>{e.label}</th><td className="num">{formatMoney(e.price)}</td></tr>)}
          <tr><th>Additional price</th><td className="num">{formatMoney(r.additional)}</td></tr>
        </tbody>
      </table>
      <div className="pf-total"><span>Total price</span><span>{r.total === null ? '—' : formatMoney(r.total)}{r.overridden ? ' (manual)' : ''}</span></div>
      <label className="pf-check"><input type="checkbox" disabled={disabled} checked={r.overridden} onChange={e => { set('override', e.target.checked ? '1' : ''); if (!e.target.checked) { set('overrideTotal', ''); set('overrideReason', '') } }} /><span>Override the total manually</span></label>
      {r.overridden && (
        <div className="pf-grid">
          <div className={`pf-field ${ctx.errors.overrideTotal ? 'pf-invalid' : ''}`} data-field="overrideTotal">
            <label className="pf-label" htmlFor="pf-overrideTotal">Manual total (RM)</label>
            <input id="pf-overrideTotal" type="text" inputMode="decimal" disabled={disabled} value={values.overrideTotal || ''} onChange={e => set('overrideTotal', e.target.value)} />
          </div>
          <div className={`pf-field ${ctx.errors.overrideReason ? 'pf-invalid' : ''}`} data-field="overrideReason">
            <label className="pf-label" htmlFor="pf-overrideReason">Reason</label>
            <input id="pf-overrideReason" type="text" disabled={disabled} value={values.overrideReason || ''} onChange={e => set('overrideReason', e.target.value)} />
          </div>
        </div>
      )}
    </div>
  )
}

/** The remarks box. For assessments it carries the pricing calculation once the standard scope is exceeded. */
export function RemarksField({ f, ctx }: { f: FormField; ctx: FieldCtx }) {
  const { def, values, set, disabled } = ctx
  const pricing = computePricing(def, values)
  return (
    <div className="pf-field pf-wide" data-field={f.id}>
      <label className="pf-label" htmlFor={`pf-${f.id}`}>{f.label}</label>
      <textarea id={`pf-${f.id}`} rows={Math.min(14, Math.max(4, effectiveRemarks(def, values).split('\n').length + 1))} disabled={disabled} value={effectiveRemarks(def, values)} onChange={e => set(f.id, e.target.value)} />
      {pricing && !disabled && <button type="button" className="pf-link" style={{ justifySelf: 'start' }} onClick={() => set(f.id, pricing.calcText)}>Write the calculation here</button>}
    </div>
  )
}
