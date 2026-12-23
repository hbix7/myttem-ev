'use client'
import { AppShell, PageHeader } from '@/components/shared'
import { PdfTemplateEditor } from '@/components/pdf-template-editor'
import { ALL_FORMS } from '@/lib/fieldsync/forms-config'
import { KIND_LABEL, principalName } from '@/lib/fieldsync/forms'

export default function TemplatesPage() {
  return (
    <AppShell crumb="Documents > Templates">
      <PageHeader title="Document templates" crumb="Documents > Templates" subtitle="Each principal has an Assessment Checklist and an Installation Report, defined once in the forms config and filled in by technicians on site or on Myttem Field." />
      <main className="content">
        <div className="notice">A sixth Principal, a changed form, a different format (Excel, direct upload) or a manufacturer-specific compliance document is a Change Request after Scope Lock.</div>
        <section className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Principal</th><th>Form</th><th>Sections</th><th>Fields</th></tr></thead>
            <tbody>
              {ALL_FORMS.map(d => (
                <tr key={d.id}>
                  <td><strong>{principalName(d.principal)}</strong></td>
                  <td>{KIND_LABEL[d.kind]}</td>
                  <td className="muted">{d.sections.map(s => s.title).join(', ')}</td>
                  <td>{d.sections.reduce((n, s) => n + s.fields.length, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <h2 style={{ fontSize: 16, margin: '8px 0 0' }}>PDF layout</h2>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Header, terms and footer used on every downloaded PDF.</p>
        <PdfTemplateEditor />
      </main>
    </AppShell>
  )
}
