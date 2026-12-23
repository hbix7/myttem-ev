/**
 * Principal form engine: types, visibility, pricing, validation and printable lines.
 *
 * Shared word for word between the office app (lib/fieldsync/forms.ts) and the mobile app
 * (lib/fieldsync/forms.ts). It has no imports. The form definitions live in forms-config.ts.
 */

export type PrincipalCode = 'UPE' | 'ZEEKR' | 'SANGITECH' | 'PROTON' | 'CHARGESINI'
export type FormKind = 'assessment' | 'installation'
export type FieldType = 'text' | 'textarea' | 'number' | 'email' | 'phone' | 'date' | 'datetime' | 'select' | 'radio' | 'checkbox' | 'signature' | 'photo' | 'scope'
export type Prefill = 'customerName' | 'address' | 'phone' | 'email' | 'technician' | 'chargerModel'

export const OTHER_PREFIX = 'Other:'
export const isOtherValue = (v?: string) => !!v && v.startsWith(OTHER_PREFIX)
export const MAX_PHOTOS = 9

/** A reading is fine when it is below `lt`, or between `min` and `max`. */
export interface FieldRule { lt?: number; min?: number; max?: number; message: string }
export type ShowIf = { id: string; equals?: string; in?: string[] } | { anyFail: true }

export interface FormField {
  id: string
  label: string
  type: FieldType
  unit?: string
  hint?: string
  placeholder?: string
  required?: boolean
  options?: string[]
  /** Adds an "Others" choice that reveals a text input. Stored as `Other: <text>`. */
  allowOther?: boolean
  /** Take the options from the technician list the app passes in. */
  optionsFrom?: 'technicians'
  /** Free text with a list of common answers to pick from. */
  suggestions?: string[]
  showIf?: ShowIf
  prefill?: Prefill
  defaultToday?: boolean
  rule?: FieldRule
  /** The remarks box that receives the pricing calculation. */
  autoCalc?: boolean
  /** Scope items. A rate is in RM per `qtyUnit`; without one the user enters it (priced forms only). */
  rate?: number
  qtyUnit?: string
  role?: 'cabling' | 'upgrade10'
  qtyDefault?: 'overTen' | 'firstTen' | 'one'
  freeQty?: number
}

export interface FormSection {
  id: string
  title: string
  hint?: string
  fields: FormField[]
  /** `otherItems` adds repeatable description and price rows; `pricing` shows the package, totals and override. */
  special?: 'otherItems' | 'pricing'
}

export interface PricingDef {
  basis: 'power' | 'phase'
  /** Keyed by the value of the power or phase field. */
  packages: Record<string, { label: string; amount: number }>
  /** Plain RM fields that are added to the additional price. */
  extraPriceIds?: string[]
}

export interface FormDef {
  id: string
  kind: FormKind
  /** The principal whose form this is. */
  principal: PrincipalCode
  title: string
  sections: FormSection[]
  pricing?: PricingDef
}

export const PRINCIPALS: { code: PrincipalCode; name: string }[] = [
  { code: 'UPE', name: 'UPE' },
  { code: 'ZEEKR', name: 'Zeekr' },
  { code: 'SANGITECH', name: 'Sangitech' },
  { code: 'PROTON', name: 'Proton e.MAS' },
  { code: 'CHARGESINI', name: 'ChargeSini' },
]
export const principalName = (c: PrincipalCode) => PRINCIPALS.find(p => p.code === c)?.name || c
export const KIND_LABEL: Record<FormKind, string> = { assessment: 'Assessment Checklist', installation: 'Installation Report' }

export const CONTRACTOR = { name: 'United Power Engineering', reg: '766515-V' }

/* ---------- values ---------- */

export type Values = Record<string, string>
const PREFIX: Record<FormKind, string> = { assessment: 'a', installation: 'i' }
/** Assessment and installation answers share one job record, so every key carries its form's prefix. */
export const formKey = (kind: FormKind, id: string) => `${PREFIX[kind]}.${id}`
export const SUBMITTED = '_submittedAt'

export function scopeValues(all: Values = {}, kind: FormKind): Values {
  const p = `${PREFIX[kind]}.`
  const out: Values = {}
  for (const k of Object.keys(all)) if (k.startsWith(p)) out[k.slice(p.length)] = all[k]
  return out
}

export const isSubmitted = (all: Values | undefined, kind: FormKind) => !!all?.[formKey(kind, SUBMITTED)]

export const num = (s?: string): number | null => {
  const t = (s ?? '').trim().replace(/,/g, '')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

const pad = (n: number) => String(n).padStart(2, '0')
export const todayLocal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const nowLocal = (d = new Date()) => `${todayLocal(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`

export const allFields = (def: FormDef) => def.sections.flatMap(s => s.fields)
export const photoList = (v?: string): string[] => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : [] } catch { return [] } }

/* ---------- readings and visibility ---------- */

export function readingFails(f: FormField, v: Values) {
  if (!f.rule) return false
  const n = num(v[f.id])
  if (n === null) return false
  const r = f.rule
  return (r.lt !== undefined && !(n < r.lt)) || (r.min !== undefined && n < r.min) || (r.max !== undefined && n > r.max)
}

export function failedReadings(def: FormDef, v: Values): FormField[] {
  return allFields(def).filter(f => f.rule && visibleBasic(f, v) && readingFails(f, v))
}

function visibleBasic(f: FormField, v: Values) {
  const s = f.showIf
  if (!s || 'anyFail' in s) return true
  const cur = v[s.id] || ''
  return s.in ? s.in.includes(cur) : cur === s.equals
}

export function visible(f: FormField, v: Values, anyFail: boolean) {
  const s = f.showIf
  if (s && 'anyFail' in s) return anyFail
  return visibleBasic(f, v)
}

/* ---------- scope quantities ---------- */

const money = (n: number) => `RM${n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const formatMoney = money
const trim = (n: number) => String(Math.round(n * 100) / 100)

/** Stored when someone empties a quantity box on purpose, so the default does not jump back in while they type. */
export const CLEARED = '~'
export const isTicked = (f: FormField, v: Values) => v[f.id] === '1'

export function defaultQty(f: FormField, len: number): number | null {
  if (f.qtyDefault === 'overTen') return Math.max(0, len - 10)
  if (f.qtyDefault === 'firstTen') return Math.min(len, 10)
  if (f.qtyDefault === 'one') return 1
  return null
}

/** What the quantity box shows: what was typed, otherwise the default taken from the cable length. */
export function qtyText(f: FormField, v: Values): string {
  const raw = v[`${f.id}.qty`]
  if (raw === CLEARED) return ''
  if (raw !== undefined && raw !== '') return raw
  const d = defaultQty(f, num(v.cableLen) ?? 0)
  return d === null ? '' : trim(d)
}
export const qtyOverridden = (f: FormField, v: Values) => (v[`${f.id}.qty`] ?? '') !== ''
export const effectiveQty = (f: FormField, v: Values) => num(qtyText(f, v))
export const rateOf = (f: FormField, v: Values) => f.rate ?? num(v[`${f.id}.rate`])

export function otherItems(v: Values): { desc: string; price: number | null }[] {
  const out: { desc: string; price: number | null }[] = []
  for (let i = 0; i < 20; i++) {
    const desc = (v[`other.${i}.desc`] || '').trim()
    const raw = (v[`other.${i}.price`] || '').trim()
    if (desc || raw) out.push({ desc, price: num(raw) })
  }
  return out
}

/* ---------- pricing (assessment) ---------- */

export interface PriceLine { id: string; label: string; qty: number; unit: string; rate: number | null; amount: number; note?: string }
export interface PricingResult {
  packageLabel: string
  packageAmount: number | null
  lines: PriceLine[]
  others: { desc: string; price: number }[]
  extras: { label: string; price: number }[]
  additional: number
  computedTotal: number | null
  total: number | null
  overridden: boolean
  exceeded: boolean
  reasons: string[]
  warnings: string[]
  calcText: string
}

export function computePricing(def: FormDef, v: Values): PricingResult | null {
  const p = def.pricing
  if (!p) return null
  const len = num(v.cableLen) ?? 0
  const scope = allFields(def).filter(f => f.type === 'scope' && visibleBasic(f, v))
  const ticked = scope.filter(f => isTicked(f, v))
  const upgrade = ticked.some(f => f.role === 'upgrade10')
  const warnings: string[] = []

  const key = p.basis === 'power' ? v.power : v.phase
  let packageLabel = 'Standard package'
  let packageAmount: number | null = null
  if (key && isOtherValue(key)) { packageLabel = 'Standard package (entered manually)'; packageAmount = num(v.pkgManual) }
  else if (key && p.packages[key]) { packageLabel = p.packages[key].label; packageAmount = p.packages[key].amount }
  else warnings.push(p.basis === 'power' ? 'Pick the charging power to set the package.' : 'Pick the TNB meter phase to set the package.')

  const lines: PriceLine[] = ticked.map(f => {
    const qty = effectiveQty(f, v) ?? 0
    const rate = rateOf(f, v)
    const unit = f.qtyUnit || ''
    let amount = rate === null ? 0 : qty * rate
    let note: string | undefined
    if (f.freeQty) {
      const billable = Math.max(0, qty - f.freeQty)
      amount = rate === null ? 0 : billable * rate
      note = `first ${f.freeQty} ${unit}s free, ${trim(billable)} charged`
    }
    if (upgrade && f.role === 'cabling') { amount = 0; note = 'replaced by the 10mm rates' }
    return { id: f.id, label: f.label, qty, unit, rate, amount, note }
  })

  const others = otherItems(v).filter(o => o.price !== null && o.price > 0).map(o => ({ desc: o.desc || 'Other item', price: o.price as number }))
  const extras = (p.extraPriceIds || []).flatMap(id => {
    const n = num(v[id]); const f = allFields(def).find(x => x.id === id)
    return n && n > 0 ? [{ label: f?.label || id, price: n }] : []
  })
  const additional = lines.reduce((s, l) => s + l.amount, 0) + others.reduce((s, o) => s + o.price, 0) + extras.reduce((s, e) => s + e.price, 0)

  const reasons: string[] = []
  if (len > 10) reasons.push(`cable length ${trim(len)} m is over 10 m`)
  if (upgrade) reasons.push('10mm upgrade selected')
  if (ticked.length || others.length || otherItems(v).length || extras.length) reasons.push('additional item selected')
  const exceeded = reasons.length > 0
  if (len > 10 && !ticked.some(f => f.role === 'cabling' || f.role === 'upgrade10')) warnings.push('Cable length is over 10 m but no cabling item is selected.')
  lines.forEach(l => { if (l.rate === null) warnings.push(`Enter a rate for ${l.label}.`) })

  const computedTotal = packageAmount === null ? null : packageAmount + additional
  const overridden = v.override === '1'
  const total = overridden ? num(v.overrideTotal) : computedTotal

  const calc: string[] = []
  calc.push(`${packageLabel}: ${packageAmount === null ? 'not set' : money(packageAmount)}`)
  if (len > 0) calc.push(`Cable length ${trim(len)} m${len > 10 ? ` (${trim(len - 10)} m beyond the standard 10 m)` : ''}`)
  if (upgrade) calc.push('10mm upgrade: the first 10 m and the remaining length use the 10mm rates instead of the standard cabling rate')
  lines.forEach(l => calc.push(`${l.label}: ${trim(l.qty)} ${l.unit} x ${l.rate === null ? 'rate not set' : `${money(l.rate)}`} = ${money(l.amount)}${l.note ? ` (${l.note})` : ''}`))
  others.forEach(o => calc.push(`${o.desc}: ${money(o.price)}`))
  extras.forEach(e => calc.push(`${e.label}: ${money(e.price)}`))
  calc.push(`Additional: ${money(additional)}`)
  calc.push(`Total = ${packageAmount === null ? 'package' : money(packageAmount)} + ${money(additional)} = ${computedTotal === null ? 'not set' : money(computedTotal)}`)
  if (overridden) calc.push(`Manual total: ${total === null ? 'not set' : money(total)}. Reason: ${(v.overrideReason || '').trim() || 'not given'}`)

  return { packageLabel, packageAmount, lines, others, extras, additional, computedTotal, total, overridden, exceeded, reasons, warnings, calcText: calc.join('\n') }
}

/** The remarks as stored, or the calculation when nothing was typed and the standard scope is exceeded. */
export function effectiveRemarks(def: FormDef, v: Values): string {
  if (v.remarks !== undefined && v.remarks !== '') return v.remarks
  const r = computePricing(def, v)
  return r?.exceeded ? r.calcText : ''
}

/* ---------- validation ---------- */

export interface Problem { id: string; label: string; message: string }

export function validate(def: FormDef, v: Values): Problem[] {
  const out: Problem[] = []
  const failed = failedReadings(def, v).length > 0
  for (const f of allFields(def)) {
    if (!visible(f, v, failed)) continue
    const val = (v[f.id] || '').trim()
    if (f.required) {
      if (f.type === 'photo' ? photoList(v[f.id]).length === 0 : !val) out.push({ id: f.id, label: f.label, message: 'Required' })
      else if (val === OTHER_PREFIX) out.push({ id: f.id, label: f.label, message: 'Type the other value' })
    } else if (val === OTHER_PREFIX) out.push({ id: f.id, label: f.label, message: 'Type the other value' })
    if (f.type === 'scope' && isTicked(f, v)) {
      const q = effectiveQty(f, v)
      if (!q || q <= 0) out.push({ id: f.id, label: f.label, message: 'Enter a quantity' })
      if (def.pricing && rateOf(f, v) === null) out.push({ id: f.id, label: f.label, message: 'Enter a rate' })
    }
  }
  const price = computePricing(def, v)
  if (price) {
    if (price.packageAmount === null && def.pricing?.basis === 'power' && isOtherValue(v.power)) out.push({ id: 'pkgManual', label: 'Package price', message: 'Enter the package price' })
    if (price.overridden) {
      if (num(v.overrideTotal) === null) out.push({ id: 'overrideTotal', label: 'Manual total', message: 'Enter the manual total' })
      if (!(v.overrideReason || '').trim()) out.push({ id: 'overrideReason', label: 'Reason for manual total', message: 'Give a reason' })
    }
  }
  return out
}

/* ---------- display ---------- */

export function display(f: FormField, v: Values): string {
  const raw = (v[f.id] || '').trim()
  switch (f.type) {
    case 'scope': return isTicked(f, v) ? `${qtyText(f, v) || '0'} ${f.qtyUnit || ''}`.trim() : 'NA'
    case 'checkbox': return raw === '1' ? 'Yes' : 'No'
    case 'photo': { const n = photoList(raw).length; return n ? `${n} photo${n > 1 ? 's' : ''}` : '—' }
    case 'signature': return raw ? 'Signed' : '—'
    case 'datetime': return raw ? raw.replace('T', ' ') : '—'
  }
  if (!raw) return '—'
  const text = isOtherValue(raw) ? raw.slice(OTHER_PREFIX.length).trim() || '—' : raw
  return f.unit ? `${text} ${f.unit}` : text
}

/** The filled in form as plain lines, used by the PDF. */
export function formToLines(def: FormDef, v: Values): string[] {
  const out: string[] = []
  const failed = failedReadings(def, v).length > 0
  for (const sec of def.sections) {
    const fields = sec.fields.filter(f => visible(f, v, failed) && f.type !== 'signature')
    if (!fields.length && !sec.special) continue
    out.push('', sec.title)
    for (const f of fields) {
      if (f.autoCalc) continue
      out.push(`- ${f.label}: ${display(f, v)}`)
    }
    if (sec.special === 'otherItems') otherItems(v).forEach(o => out.push(`- Other item: ${o.desc || '—'} ${o.price === null ? '' : money(o.price)}`.trim()))
    if (sec.special === 'pricing') {
      const r = computePricing(def, v)
      if (r) {
        out.push(`- Scope: ${r.exceeded ? 'Exceeded Standard Scope' : 'Within standard scope'}`)
        out.push(`- ${r.packageLabel}: ${r.packageAmount === null ? '—' : money(r.packageAmount)}`)
        out.push(`- Additional price: ${money(r.additional)}`)
        out.push(`- Total price: ${r.total === null ? '—' : money(r.total)}${r.overridden ? ' (manual)' : ''}`)
      }
    }
  }
  const remarks = def.kind === 'assessment' ? effectiveRemarks(def, v) : v.remarks
  if (remarks) out.push('', 'Remarks', ...remarks.split('\n'))
  const signed = allFields(def).filter(f => f.type === 'signature').map(f => `${f.label}: ${v[f.id] ? 'signed' : 'not signed'}`)
  if (signed.length) out.push('', 'Signatures', ...signed.map(s => `- ${s}`))
  return out
}

/** Everything the form still needs before it can be submitted, as short labels. */
export const problemsText = (p: Problem[]) => p.map(x => `${x.label}${x.message === 'Required' ? '' : ` (${x.message.toLowerCase()})`}`)
