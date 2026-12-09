'use client'
import { AppShell, PageHeader, StatusPill } from '@/components/shared'
import { EV_TEMPLATES } from '@/lib/evdocs'
import { PdfTemplateEditor } from '@/components/pdf-template-editor'
import { InstallFormManager } from '@/components/install-form-manager'

export default function TemplatesPage() {
  return (
    <AppShell crumb="Documents > Templates">
      <PageHeader title="Document templates" crumb="Documents > Templates" subtitle="Ten templates: a Technical Assessment Form and an Installation Report for each of the five principals." />
      <main className="content">
        <div className="notice">A sixth Principal, a changed form, a different format (Excel, direct upload) or a manufacturer-specific compliance document is a Change Request after Scope Lock.</div>
        <section className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Principal</th><th>Document</th><th>Sections</th><th>Status</th></tr></thead>
            <tbody>
              {EV_TEMPLATES.map(t => (
                <tr key={t.id}>
                  <td><strong>{t.principal}</strong></td>
                  <td>{t.type}</td>
                  <td className="muted">{t.fields.join(', ')}</td>
                  <td><StatusPill>{t.status}</StatusPill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <h2 style={{ fontSize: 16, margin: '8px 0 0' }}>Installation forms</h2>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Filled in by the technician on Myttem Field during an installation. Duplicate the Proton form for another principal, then adjust it.</p>
        <InstallFormManager />
        <h2 style={{ fontSize: 16, margin: '8px 0 0' }}>PDF layout</h2>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Header, terms and footer used on every downloaded PDF.</p>
        <PdfTemplateEditor />
      </main>
    </AppShell>
  )
}
