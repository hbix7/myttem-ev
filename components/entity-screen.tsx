'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { AppShell, FilterBar, PageHeader } from '@/components/shared'
import { DataTable, Drawer, FormModal } from '@/components/admin-screens'

export type EntityField = {
  name: string
  label: string
  type?: 'text' | 'email' | 'tel' | 'number' | 'select'
  options?: { value: string; label: string }[]
  required?: boolean
  placeholder?: string
  editOnly?: boolean
}
export type EntityRow = Record<string, string | number | boolean>
export type EntityValues = Record<string, string>

interface Props {
  title: string
  crumb: string
  singular: string
  rows: EntityRow[]
  columns: string[]
  helper: string
  fields: EntityField[]
  searchPlaceholder?: string
  onCreate: (values: EntityValues) => void
  onUpdate: (id: string, values: EntityValues) => void
}

function initialValues(fields: EntityField[], row?: EntityRow): EntityValues {
  const out: EntityValues = {}
  for (const f of fields) {
    const stored = row?.[`_${f.name}`]
    out[f.name] = stored !== undefined ? String(stored) : f.type === 'select' ? f.options?.[0]?.value ?? '' : ''
  }
  return out
}

function FieldInputs({ fields, values, onChange }: { fields: EntityField[]; values: EntityValues; onChange: (name: string, value: string) => void }) {
  return (
    <>
      {fields.map(f => (
        <label key={f.name}>
          {f.label}{f.required ? ' *' : ''}
          {f.type === 'select' ? (
            <select value={values[f.name] ?? ''} onChange={e => onChange(f.name, e.target.value)}>
              {f.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <input
              type={f.type ?? 'text'}
              value={values[f.name] ?? ''}
              placeholder={f.placeholder}
              min={f.type === 'number' ? 0 : undefined}
              onChange={e => onChange(f.name, e.target.value)}
            />
          )}
        </label>
      ))}
    </>
  )
}

export function EntityScreen({ title, crumb, singular, rows, columns, helper, fields, searchPlaceholder, onCreate, onUpdate }: Props) {
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<EntityRow>()
  const [values, setValues] = useState<EntityValues>({})

  const filtered = rows.filter(r => Object.values(r).some(v => String(v).toLowerCase().includes(query.toLowerCase())))
  const createFields = fields.filter(f => !f.editOnly)

  const validate = (list: EntityField[]) => {
    const missing = list.find(f => f.required && !values[f.name]?.trim())
    if (missing) {
      toast.error(`${missing.label} is required`)
      return false
    }
    return true
  }

  const openCreate = () => {
    setValues(initialValues(createFields))
    setCreating(true)
  }
  const openEdit = (row: EntityRow) => {
    setValues(initialValues(fields, row))
    setEditing(row)
  }
  const change = (name: string, value: string) => setValues(v => ({ ...v, [name]: value }))

  const saveCreate = () => {
    if (!validate(createFields)) return
    onCreate(values)
    toast.success(`${singular} created`)
    setCreating(false)
  }
  const saveEdit = () => {
    if (!editing || !validate(fields)) return
    onUpdate(String(editing._id), values)
    toast.success(`${singular} saved`)
    setEditing(undefined)
  }

  return (
    <AppShell crumb={crumb}>
      <PageHeader
        title={title}
        crumb={crumb}
        action={<button className="button primary" onClick={openCreate}><Plus size={15} /> New {singular}</button>}
      />
      <p className="page-intro">{helper}</p>
      <FilterBar search={query} onSearch={setQuery} placeholder={searchPlaceholder}>{null}</FilterBar>
      <DataTable rows={filtered} columns={columns} onRow={openEdit} />
      {editing && (
        <Drawer title={`Edit ${singular}`} onClose={() => setEditing(undefined)}>
          <FieldInputs fields={fields} values={values} onChange={change} />
          <button className="button primary full" onClick={saveEdit}>Save changes</button>
        </Drawer>
      )}
      {creating && (
        <FormModal title={`New ${singular}`} subtitle={`Create a ${singular.toLowerCase()} record.`} onClose={() => setCreating(false)} onSave={saveCreate}>
          <FieldInputs fields={createFields} values={values} onChange={change} />
        </FormModal>
      )}
    </AppShell>
  )
}
