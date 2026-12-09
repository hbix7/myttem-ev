'use client'
import { useState } from 'react'
import { Copy, Trash2 } from 'lucide-react'
import { useStore } from '@/lib/store'
import { useInstallFormStore } from '@/lib/store/installforms'
import { principalCode } from '@/lib/ev'
import type { InstallFormTemplate } from '@/lib/fieldsync/contract'

const TYPE_LABEL: Record<string, string> = { text: 'Text', number: 'Number', choice: 'Choice', qty: 'Quantity or NA', custom: 'Extra line' }

function TemplateCard({ t }: { t: InstallFormTemplate }) {
  const { rename, updateField, updateTest, remove, duplicate, templates } = useInstallFormStore()
  const principals = useStore(s => s.principals)
  const free = principals.filter(p => !templates.some(x => x.principalCode === principalCode(p.id)))
  const [target, setTarget] = useState('')
  const [message, setMessage] = useState('')
  const owner = principals.find(p => principalCode(p.id) === t.principalCode)
  const fields = t.sections.flatMap(s => s.fields)

  const copy = () => {
    const p = free.find(x => x.id === (target || free[0]?.id))
    if (!p) return
    setMessage(duplicate(t.id, principalCode(p.id), p.name) || `Copied for ${p.name}. Edit the copy below.`)
    setTarget('')
  }

  return (
    <section className="table-wrap" style={{ padding: 16, display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
        <label style={{ flex: '1 1 280px', display: 'grid', gap: 4, fontSize: 12 }}>Form name
          <input value={t.name} onChange={e => rename(t.id, e.target.value)} />
        </label>
        <span className="muted" style={{ fontSize: 13 }}>{owner?.name || t.principalCode} · {fields.length} fields · {t.tests.length} tests</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 8 }}>
        <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>Duplicate for principal
          <select value={target || free[0]?.id || ''} onChange={e => setTarget(e.target.value)} disabled={!free.length}>
            {free.length ? free.map(p => <option key={p.id} value={p.id}>{p.name}</option>) : <option>Every principal has a form</option>}
          </select>
        </label>
        <button type="button" className="button secondary" onClick={copy} disabled={!free.length}><Copy size={14} aria-hidden /> Duplicate</button>
        <button type="button" className="button secondary" onClick={() => { if (window.confirm(`Delete "${t.name}"? Installation jobs for this principal go back to the standard checklist.`)) remove(t.id) }}><Trash2 size={14} aria-hidden /> Delete</button>
      </div>
      {message && <p role="status" className="muted" style={{ margin: 0, fontSize: 13 }}>{message}</p>}

      {t.sections.map(sec => (
        <details key={sec.id}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{sec.title} <span className="muted" style={{ fontWeight: 400 }}>({sec.fields.length})</span></summary>
          <table className="data-table" style={{ marginTop: 8 }}>
            <thead><tr><th>Label on the phone</th><th>Type</th><th>Required</th></tr></thead>
            <tbody>
              {sec.fields.map(x => (
                <tr key={x.id}>
                  <td><input aria-label={`Label for ${x.label}`} value={x.label} onChange={e => updateField(t.id, x.id, { label: e.target.value })} style={{ width: '100%' }} /></td>
                  <td className="muted">{TYPE_LABEL[x.type]}{x.options ? `: ${x.options.join(', ')}${x.allowOther ? ', Others' : ''}` : ''}{x.unit ? ` (${x.unit})` : ''}</td>
                  <td><input type="checkbox" aria-label={`${x.label} required`} checked={!!x.required} disabled={x.type === 'qty' || x.type === 'custom'} onChange={e => updateField(t.id, x.id, { required: e.target.checked })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}

      <details>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Testing and commissioning <span className="muted" style={{ fontWeight: 400 }}>({t.tests.length})</span></summary>
        <table className="data-table" style={{ marginTop: 8 }}>
          <thead><tr><th>Test</th><th>Choices</th></tr></thead>
          <tbody>
            {t.tests.map(x => (
              <tr key={x.id}>
                <td><input aria-label={`Test ${x.label}`} value={x.label} onChange={e => updateTest(t.id, x.id, { label: e.target.value })} style={{ width: '100%' }} /></td>
                <td className="muted">{x.options.join(' / ')}{x.result ? ` · result: ${x.result.label}${x.result.unit ? ` (${x.result.unit})` : ''}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

export function InstallFormManager() {
  const templates = useInstallFormStore(s => s.templates)
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {templates.length ? templates.map(t => <TemplateCard key={t.id} t={t} />) : <p className="muted">No installation forms. Reset to restore the Proton form.</p>}
    </div>
  )
}
