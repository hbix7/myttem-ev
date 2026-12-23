'use client'
import { CONTRACTOR, SUBMITTED, computePricing, display, effectiveRemarks, failedReadings, formatMoney, otherItems, photoList, principalName, visible, type FormDef, type PrincipalCode, type Values } from '@/lib/fieldsync/forms'
import './forms.css'

interface Props { def: FormDef; values: Values; brand: PrincipalCode; reference?: string; onEdit?: () => void }

/** The submitted form laid out for reading and printing, headed with the principal's name. */
export function FormSummary({ def, values, brand, reference, onEdit }: Props) {
  const failed = failedReadings(def, values)
  const pricing = computePricing(def, values)
  const when = values[SUBMITTED] ? new Date(values[SUBMITTED]).toLocaleString('en-MY') : ''
  const remarks = def.kind === 'assessment' ? effectiveRemarks(def, values) : values.remarks || ''
  const signs = def.sections.flatMap(s => s.fields).filter(f => f.type === 'signature')

  return (
    <div className="pf">
      <div className="pf-actions pf-noprint">
        <button type="button" className="pf-btn primary" onClick={() => window.print()}>Print or save as PDF</button>
        {onEdit && <button type="button" className="pf-btn" onClick={onEdit}>Edit the form</button>}
        <span className="pf-hint">Submitted {when}</span>
      </div>
      <article className="pf-sum pf-print" aria-label={`${def.title} summary`}>
        <header className="pf-sum-head">
          <div>
            <h1>{principalName(brand)}</h1>
            <div>{def.kind === 'assessment' ? 'Technical Assessment Form' : 'Installation Report'}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            {reference && <div><strong>{reference}</strong></div>}
            <div>{def.title}</div>
            {when && <div>Submitted {when}</div>}
          </div>
        </header>

        {def.sections.map(sec => {
          const fields = sec.fields.filter(f => visible(f, values, failed.length > 0) && f.type !== 'signature' && f.type !== 'photo' && !f.autoCalc && !(f.id === 'remarks'))
          const photos = sec.fields.filter(f => f.type === 'photo' && photoList(values[f.id]).length)
          const others = sec.special === 'otherItems' ? otherItems(values) : []
          if (!fields.length && !photos.length && !others.length && sec.special !== 'pricing') return null
          return (
            <section key={sec.id}>
              <h3>{sec.title}</h3>
              {sec.special === 'pricing' && pricing ? (
                <>
                  <p><strong>{pricing.exceeded ? 'Exceeded Standard Scope' : 'Within standard scope'}</strong></p>
                  <table className="pf-table"><tbody>
                    <tr><th>{pricing.packageLabel}</th><td className="num">{pricing.packageAmount === null ? '—' : formatMoney(pricing.packageAmount)}</td></tr>
                    <tr><th>Additional price</th><td className="num">{formatMoney(pricing.additional)}</td></tr>
                    <tr><th>Total price{pricing.overridden ? ' (manual)' : ''}</th><td className="num"><strong>{pricing.total === null ? '—' : formatMoney(pricing.total)}</strong></td></tr>
                  </tbody></table>
                </>
              ) : (
                <table className="pf-table"><tbody>
                  {fields.map(f => <tr key={f.id}><th>{f.label}</th><td>{display(f, values)}</td></tr>)}
                  {others.map((o, i) => <tr key={`o${i}`}><th>Other item: {o.desc || '—'}</th><td>{o.price === null ? '—' : formatMoney(o.price)}</td></tr>)}
                </tbody></table>
              )}
              {photos.map(f => (
                <div key={f.id}>
                  <p className="pf-hint" style={{ color: '#555', marginTop: 8 }}>{f.label}</p>
                  <div className="pf-sum-imgs">{/* eslint-disable-next-line @next/next/no-img-element */}{photoList(values[f.id]).map((src, i) => <img key={i} src={src || '/placeholder.svg'} alt={`${f.label} ${i + 1}`} />)}</div>
                </div>
              ))}
            </section>
          )
        })}

        {remarks && <section><h3>Remarks</h3><pre>{remarks}</pre></section>}

        <section>
          <h3>Signatures</h3>
          <div className="pf-sum-signs">
            {signs.map(f => {
              const nameId = f.id === 'techSign' ? 'techName' : 'custName'
              const dateId = f.id === 'techSign' ? 'techDate' : 'custDate'
              return (
                <div key={f.id} className="pf-sum-sign">
                  <div>{/* eslint-disable-next-line @next/next/no-img-element */}{values[f.id] ? <img src={values[f.id]} alt={f.label} /> : <em>Not signed</em>}</div>
                  <div><strong>{values[nameId] || '—'}</strong></div>
                  <div>{f.label.replace(/ signature$/, '')} · {values[dateId] || '—'}</div>
                </div>
              )
            })}
          </div>
        </section>
        <footer className="pf-sum-foot">{CONTRACTOR.name} ({CONTRACTOR.reg})</footer>
      </article>
    </div>
  )
}
