'use client'
import { EntityScreen } from '@/components/entity-screen'
import { useStore } from '@/lib/store'

const STATUS = [{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]

export default function JobTypes() {
  const { jobTypes, checklistItems, addJobType, updateJobType } = useStore()
  const rows = jobTypes.map(t => {
    const status = t.active === false ? 'Inactive' : 'Active'
    return {
      Code: t.code,
      Name: t.name,
      SLA: `${t.slaHours} hours`,
      Checklist: `${checklistItems.filter(c => c.jobTypeId === t.id).length} items`,
      Status: status,
      _id: t.id,
      _name: t.name,
      _code: t.code,
      _slaHours: t.slaHours,
      _status: status,
    }
  })
  return (
    <EntityScreen
      title="Job Types"
      crumb="Master Data > Job Types"
      singular="Job type"
      rows={rows}
      columns={['Code', 'Name', 'SLA', 'Checklist', 'Status']}
      helper="Configure SLA targets and ordered technician checklists."
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'code', label: 'Code (3 letters)', placeholder: 'e.g. BRK' },
        { name: 'slaHours', label: 'SLA (hours)', type: 'number', required: true },
        { name: 'status', label: 'Status', type: 'select', options: STATUS, editOnly: true },
      ]}
      onCreate={v => addJobType({ name: v.name.trim(), code: v.code.trim() || v.name.trim(), slaHours: Number(v.slaHours) || 24 })}
      onUpdate={(id, v) => updateJobType(id, { name: v.name.trim(), code: (v.code.trim() || v.name.trim()).slice(0, 3).toUpperCase(), slaHours: Number(v.slaHours) || 24, active: v.status === 'Active' })}
    />
  )
}
