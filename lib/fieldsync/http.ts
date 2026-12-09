import { NextResponse } from 'next/server'

/*
 * CORS and the optional shared key for the /api/field/* routes.
 * FIELD_ALLOWED_ORIGINS: comma-separated origins of the mobile app (default: any).
 * FIELD_SYNC_KEY: when set, every request must send it in the x-field-key header.
 */
const allowed = (process.env.FIELD_ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean)

function cors(req: Request) {
  const origin = req.headers.get('origin') || ''
  const allow = allowed.includes('*') ? '*' : allowed.includes(origin) ? origin : allowed[0]
  return { 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS', 'Access-Control-Allow-Headers': 'content-type,x-field-key', 'Access-Control-Max-Age': '600', Vary: 'Origin', 'Cache-Control': 'no-store' }
}

export const json = (req: Request, body: unknown, status = 200) => NextResponse.json(body, { status, headers: cors(req) })
export const preflight = (req: Request) => new NextResponse(null, { status: 204, headers: cors(req) })

export function unauthorised(req: Request) {
  const key = process.env.FIELD_SYNC_KEY
  if (!key || req.headers.get('x-field-key') === key) return null
  return json(req, { error: 'Missing or wrong x-field-key' }, 401)
}
