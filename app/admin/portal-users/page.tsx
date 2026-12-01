'use client'
import { EntityScreen } from '@/components/entity-screen'
import { useStore } from '@/lib/store'

const STATUS = [{ value: 'Active', label: 'Active' }, { value: 'Disabled', label: 'Disabled' }]

export default function PortalUsers() {
  const { users, customers, addUser, updateUser } = useStore()
  const customerName = (id?: string) => customers.find(c => c.id === id)?.name ?? '-'
  const rows = users
    .filter(u => u.role === 'portal')
    .map(u => {
      const status = u.active ? 'Active' : 'Disabled'
      return {
        Login: u.email,
        Customer: customerName(u.customerId),
        Scope: 'All customer jobs',
        Status: status,
        _id: u.id,
        _name: u.name,
        _email: u.email,
        _customerId: u.customerId ?? '',
        _status: status,
      }
    })
  const customerOptions = customers.map(c => ({ value: c.id, label: c.name }))
  return (
    <EntityScreen
      title="Portal Users"
      crumb="Admin > Portal Users"
      singular="Portal user"
      rows={rows}
      columns={['Login', 'Customer', 'Scope', 'Status']}
      helper="Control view-only customer portal access and review activity."
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'email', label: 'Login email', type: 'email', required: true },
        { name: 'customerId', label: 'Customer', type: 'select', options: customerOptions },
        { name: 'status', label: 'Status', type: 'select', options: STATUS, editOnly: true },
      ]}
      onCreate={v => addUser({ name: v.name.trim(), email: v.email.trim(), role: 'portal', customerId: v.customerId })}
      onUpdate={(id, v) => updateUser(id, { name: v.name.trim(), email: v.email.trim(), customerId: v.customerId, active: v.status === 'Active' })}
    />
  )
}
