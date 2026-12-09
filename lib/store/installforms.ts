'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { InstallFormField, InstallFormSection, InstallFormTemplate, InstallFormTest } from '@/lib/fieldsync/contract'

const f = (id: string, label: string, type: InstallFormField['type'], extra: Partial<InstallFormField> = {}): InstallFormField => ({ id, label, type, ...extra })
const scope = (id: string, label: string, unit: string) => f(id, label, 'qty', { unit })

/** Proton e.MAS Home Charging Installation Report (form IR00), field for field. */
const PROTON_SECTIONS: InstallFormSection[] = [
  { id: 'verification', title: 'Installation verification', hint: 'Standard installation', fields: [
    f('mcb', 'MCB brand / model / rating', 'text', { required: true, placeholder: 'e.g. Maxguard 40A 2 pole' }),
    f('rccb', 'RCCB brand / model / rating', 'text', { required: true, placeholder: 'e.g. Hime 40A 2 pole 30mA' }),
    f('serial', 'Charger serial number', 'text', { required: true, placeholder: 'Scan or enter serial number' }),
    f('auth', 'Charging authorization', 'choice', { options: ['Auto-start', 'RFID'], required: true }),
    f('rfidQty', 'RFID cards', 'number', { unit: 'pcs', required: true, showIf: { id: 'auth', equals: 'RFID' } }),
    f('current', 'Charging current', 'choice', { options: ['16A', '32A'], allowOther: true, required: true }),
    f('phase', 'Phase', 'choice', { options: ['Single phase', 'Three phase'], required: true }),
    f('cable', 'Cable size', 'choice', { options: ['6mmsq'], allowOther: true, required: true }),
    f('cableLen', 'Total cable length', 'number', { unit: 'm', required: true }),
    f('fuse', 'TNB fuse', 'choice', { options: ['32A', '63A', '100A'], allowOther: true, required: true }),
  ] },
  { id: 'scope', title: 'Additional scope', hint: 'Leave blank when not used (printed as NA)', fields: [
    scope('single', 'Single phase cabling works', 'm'),
    scope('three', 'Three phase cabling works', 'm'),
    scope('gi', 'GI conduit', 'm'),
    scope('concealed', 'Concealed cabling works', 'm'),
    scope('tray', 'Metal cable tray', 'm'),
    scope('ceiling', 'Ceiling manhole opening and repair', 'pc'),
    scope('iso7', 'Electrical isolator 7kW', 'pc'),
    scope('iso22', 'Electrical isolator 22kW', 'pc'),
    f('extra1', 'Other item', 'custom', { unit: 'qty' }),
    f('extra2', 'Other item', 'custom', { unit: 'qty' }),
  ] },
]

const PROTON_TESTS: InstallFormTest[] = [
  { id: 't1', label: 'Verify the connection of incoming cables to chargers', options: ['Good', 'Not good', 'NA'], result: { label: 'Cable' } },
  { id: 't2', label: 'Measure the voltage of the charging station', options: ['Good', 'Not good', 'NA'], result: { label: 'Voltage', unit: 'V' } },
  { id: 't3', label: 'Test the installed RCCB using EV simulator', options: ['Good', 'Not good', 'NA'], result: { label: 'Trip test' } },
  { id: 't4', label: 'Check the overall status of the EV simulator', options: ['Pass', 'Fail', 'NA'] },
  { id: 't5', label: 'Measure the current of the charging station using an EV car', options: ['Good', 'Not good', 'NA'], result: { label: 'Current', unit: 'A' } },
  { id: 't6', label: 'Brief customer on the operation of the charging station', options: ['Yes', 'No'] },
]

export const PROTON_TEMPLATE: InstallFormTemplate = { id: 'if-proton', name: 'Proton e.MAS Home Charging Installation Report', principalCode: 'PROTON', sections: PROTON_SECTIONS, tests: PROTON_TESTS }

type State = {
  templates: InstallFormTemplate[]
  /** Copies a template for another principal. Returns an error message, or nothing when it worked. */
  duplicate: (id: string, principalCode: string, principalName: string) => string | undefined
  rename: (id: string, name: string) => void
  updateField: (id: string, fieldId: string, patch: Partial<InstallFormField>) => void
  updateTest: (id: string, testId: string, patch: Partial<InstallFormTest>) => void
  remove: (id: string) => void
  reset: () => void
}

const touch = (t: InstallFormTemplate): InstallFormTemplate => ({ ...t, updatedAt: new Date().toISOString() })
const mapTemplate = (list: InstallFormTemplate[], id: string, fn: (t: InstallFormTemplate) => InstallFormTemplate) => list.map(t => t.id === id ? touch(fn(t)) : t)

export const useInstallFormStore = create<State>()(persist((set, get) => ({
  templates: [PROTON_TEMPLATE],
  duplicate: (id, principalCode, principalName) => {
    const src = get().templates.find(t => t.id === id)
    if (!src) return 'Template not found.'
    if (get().templates.some(t => t.principalCode === principalCode)) return `${principalName} already has an installation form. Delete it first to replace it.`
    const copy: InstallFormTemplate = touch({ ...JSON.parse(JSON.stringify(src)), id: `if-${principalCode.toLowerCase()}-${Date.now().toString(36)}`, name: `${principalName} installation form`, principalCode })
    set(s => ({ templates: [...s.templates, copy] }))
  },
  rename: (id, name) => set(s => ({ templates: mapTemplate(s.templates, id, t => ({ ...t, name })) })),
  updateField: (id, fieldId, patch) => set(s => ({ templates: mapTemplate(s.templates, id, t => ({ ...t, sections: t.sections.map(sec => ({ ...sec, fields: sec.fields.map(x => x.id === fieldId ? { ...x, ...patch } : x) })) })) })),
  updateTest: (id, testId, patch) => set(s => ({ templates: mapTemplate(s.templates, id, t => ({ ...t, tests: t.tests.map(x => x.id === testId ? { ...x, ...patch } : x) })) })),
  remove: id => set(s => ({ templates: s.templates.filter(t => t.id !== id) })),
  reset: () => set({ templates: [PROTON_TEMPLATE] }),
}), { name: 'myttem-install-forms' }))

export const installFormFor = (principalCode?: string) => principalCode ? useInstallFormStore.getState().templates.find(t => t.principalCode === principalCode) : undefined
