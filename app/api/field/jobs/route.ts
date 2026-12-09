import { jobsFor } from '@/lib/fieldsync/server'
import { json, preflight, unauthorised } from '@/lib/fieldsync/http'

export const dynamic = 'force-dynamic'

/** Myttem Field: the jobs assigned to one technician (?tech=u4), or all technician jobs. */
export async function GET(req: Request) {
  const denied = unauthorised(req); if (denied) return denied
  const tech = new URL(req.url).searchParams.get('tech')
  return json(req, await jobsFor(tech))
}

export const OPTIONS = preflight
