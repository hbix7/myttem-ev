'use client'
import { useMemo, useState } from 'react'
import { AppShell, EmptyState, FilterBar, PageHeader, StatusPill } from '@/components/shared'
import { useStore } from '@/lib/store'
import { toast } from 'sonner'
import { Plus, X } from 'lucide-react'

type Row = Record<string, string | number | boolean>
export function DataTable({ rows, columns, onRow }: { rows: Row[]; columns: string[]; onRow?: (row: Row) => void }) {
  const [sort, setSort] = useState(columns[0])
  const sorted = useMemo(() => [...rows].sort((a,b) => String(a[sort] ?? '').localeCompare(String(b[sort] ?? ''))), [rows, sort])
  return <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c}><button className="table-sort" onClick={() => setSort(c)}>{c} ↕</button></th>)}</tr></thead><tbody>{sorted.map((row, i) => <tr key={i} onClick={() => onRow?.(row)} className={onRow ? 'clickable' : ''}>{columns.map(c => <td key={c}>{c === 'Status' ? <StatusPill>{String(row[c])}</StatusPill> : String(row[c] ?? '—')}</td>)}</tr>)}</tbody></table>{!rows.length && <EmptyState title="No records yet" helper="Create a record to get started."/>}</div>
}
export function FormModal({ title, subtitle, children, onClose, onSave }: { title: string; subtitle: string; children: React.ReactNode; onClose: () => void; onSave: () => void }) { return <div className="modal-backdrop"><div className="modal-card" role="dialog" aria-modal="true" aria-label={title}><button className="modal-close" onClick={onClose} aria-label="Close"><X size={17}/></button><p className="eyebrow">Form</p><h2>{title}</h2><p className="muted">{subtitle}</p><div className="form-grid">{children}</div><div className="modal-footer"><button className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" onClick={onSave}>Save</button></div></div></div> }
export function Drawer({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) { return <div className="drawer-backdrop" onClick={onClose}><aside className="drawer" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}><div className="drawer-head"><h2>{title}</h2><button className="icon-button" onClick={onClose}><X size={16}/></button></div>{children}</aside></div> }
