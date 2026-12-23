import type { Job } from '@/lib/types'
import { computePricing, isSubmitted, scopeValues } from './forms'
import { getForm } from './forms-config'
import type { PrincipalCode } from './forms'

export interface AssessedLine { key: string; label: string; qty: number; unitPrice: number }
export interface AssessedQuote { lines: AssessedLine[]; total: number; calcText: string; principalLabel: string }

/**
 * The priced lines of a submitted assessment, in the form a quotation can use.
 * Every amount comes from the form itself (package, additional scope, other items, any manual override),
 * so the quotation total equals the assessment total.
 */
export function assessedQuote(job: Job, principal: PrincipalCode): AssessedQuote | undefined {
  const form = job.field?.form ?? job.ev?.assessmentField?.form
  if (!isSubmitted(form, 'assessment')) return undefined
  const def = getForm(principal, 'assessment')
  const values = scopeValues(form, 'assessment')
  const r = computePricing(def, values)
  if (!r || r.packageAmount === null || r.total === null) return undefined

  const lines: AssessedLine[] = [{ key: 'package', label: r.packageLabel, qty: 1, unitPrice: r.packageAmount }]

  for (const l of r.lines) {
    // The amount already allows for free quantities and for cabling replaced by the 10mm rates.
    if (l.rate === null || l.rate <= 0 || l.amount <= 0) continue
    lines.push({ key: l.id, label: l.label, qty: Math.round((l.amount / l.rate) * 100) / 100, unitPrice: l.rate })
  }
  r.others.forEach((o, i) => lines.push({ key: `other.${i}`, label: o.desc, qty: 1, unitPrice: o.price }))
  r.extras.forEach((e, i) => lines.push({ key: `extra.${i}`, label: e.label, qty: 1, unitPrice: e.price }))

  const itemised = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)
  const gap = Math.round((r.total - itemised) * 100) / 100
  if (gap !== 0) {
    const reason = (values.overrideReason || '').trim()
    lines.push({ key: 'adjustment', label: `Manual price adjustment${reason ? ` (${reason})` : ''}`, qty: 1, unitPrice: gap })
  }
  return { lines, total: r.total, calcText: r.calcText, principalLabel: r.packageLabel }
}

export type LineChange = 'unchanged' | 'changed' | 'added'

/** Whether a quotation line is still as the assessment priced it. Lines that did not come from the assessment are "added". */
export function lineChange(l: { assessKey?: string; assessedQty?: number; assessedUnitPrice?: number; qty: number; unitPrice: number }): LineChange {
  if (!l.assessKey) return 'added'
  return l.qty === l.assessedQty && l.unitPrice === l.assessedUnitPrice ? 'unchanged' : 'changed'
}
