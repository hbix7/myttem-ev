import { putSnapshot } from '@/lib/fieldsync/server'
import { json, preflight, unauthorised } from '@/lib/fieldsync/http'
import type { FieldJob, FieldTechnician } from '@/lib/fieldsync/contract'

export const dynamic = 'force-dynamic'

/** The office app publishes the technician jobs from its records. */
export async function PUT(req: Request) {
  const denied = unauthorised(req); if (denied) return denied
  const body = await req.json().catch(() => null) as { technicians?: FieldTechnician[]; jobs?: FieldJob[]; appliedSeq?: number; sourceId?: string; sourceRev?: number } | null
  if (!body || !Array.isArray(body.jobs) || !Array.isArray(body.technicians)) return json(req, { error: 'Expected { technicians, jobs, appliedSeq }' }, 400)
  return json(req, await putSnapshot({
    technicians: body.technicians, jobs: body.jobs, appliedSeq: Number(body.appliedSeq) || 0,
    sourceId: typeof body.sourceId === 'string' && body.sourceId ? body.sourceId.slice(0, 80) : 'legacy', sourceRev: Number(body.sourceRev) || 0,
  }))
}

export const OPTIONS = preflight
