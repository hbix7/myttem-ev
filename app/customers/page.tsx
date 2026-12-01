'use client'
import { EntityScreen } from '@/components/entity-screen'
import { useStore } from '@/lib/store'

const YES_NO = [{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]

export default function Customers() {
  const { customers, addCustomer, updateCustomer } = useStore()
  const rows = customers.map(c => ({
    Customer: c.name,
    Contact: c.contact || '-',
    Commercial: c.isCommercial ? 'Yes' : 'No',
    Status: 'Active',
    _id: c.id,
    _name: c.name,
    _contact: c.contact,
    _phone: c.phone,
    _email: c.email,
    _sqlAccCode: c.sqlAccCode,
    _commercial: c.isCommercial ? 'Yes' : 'No',
  }))
  return (
    <EntityScreen
      title="Customers"
      crumb="Customers"
      singular="Customer"
      rows={rows}
      columns={['Customer', 'Contact', 'Commercial', 'Status']}
      helper="Manage commercial customers and their portal eligibility."
      searchPlaceholder="Search customer or contact..."
      fields={[
        { name: 'name', label: 'Customer name', required: true, placeholder: 'e.g. Sunway Retail Sdn Bhd' },
        { name: 'contact', label: 'Contact person' },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'sqlAccCode', label: 'SQL account code' },
        { name: 'commercial', label: 'Commercial customer', type: 'select', options: YES_NO },
      ]}
      onCreate={v => addCustomer({ name: v.name.trim(), contact: v.contact, phone: v.phone, email: v.email, sqlAccCode: v.sqlAccCode, isCommercial: v.commercial === 'Yes' })}
      onUpdate={(id, v) => updateCustomer(id, { name: v.name.trim(), contact: v.contact, phone: v.phone, email: v.email, sqlAccCode: v.sqlAccCode, isCommercial: v.commercial === 'Yes' })}
    />
  )
}
