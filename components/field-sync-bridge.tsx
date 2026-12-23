'use client'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import { applyEventToOffice, buildSnapshot } from '@/lib/fieldsync/office'
import type { StoredFieldEvent } from '@/lib/fieldsync/contract'

/*
 * Keeps this office browser and Myttem Field in step:
 *   office -> phones: publishes technician jobs whenever the store changes (and every 20 s as a heartbeat)
 *   phones -> office: polls every 3 s for technician events and applies them to the store
 * The cursor is shared by all tabs of this browser, and a Web Lock makes sure only one tab applies an event.
 */
const CURSOR = 'myttem-field-sync-seq'
const POLL_MS = 3000
const HEARTBEAT_MS = 20000
const headers: HeadersInit = { 'content-type': 'application/json', ...(process.env.NEXT_PUBLIC_FIELD_SYNC_KEY ? { 'x-field-key': process.env.NEXT_PUBLIC_FIELD_SYNC_KEY } : {}) }

const readCursor = () => { try { return Number(localStorage.getItem(CURSOR) || 0) } catch { return 0 } }
const writeCursor = (n: number) => { try { localStorage.setItem(CURSOR, String(n)) } catch { /* storage unavailable */ } }

/*
 * Every office browser keeps its own records, so each one identifies itself and says when its records were last
 * edited. The server publishes only the most recently edited browser, so two open offices cannot overwrite each
 * other on the phones. A browser that has never been edited reports 0 and never displaces one that is publishing.
 */
const SOURCE = 'myttem-field-sync-source'
const REVISION = 'myttem-field-sync-rev'
const sourceId = () => { try { let id = localStorage.getItem(SOURCE); if (!id) { id = crypto.randomUUID(); localStorage.setItem(SOURCE, id) } return id } catch { return 'unknown' } }
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return String(h >>> 0) + ':' + s.length }
function revisionFor(content: string) {
  try {
    const sig = hash(content)
    const saved = JSON.parse(localStorage.getItem(REVISION) || 'null') as { sig: string; rev: number } | null
    if (saved?.sig === sig) return saved.rev
    const rev = saved ? Date.now() : 0
    localStorage.setItem(REVISION, JSON.stringify({ sig, rev }))
    return rev
  } catch { return 0 }
}
let warned = false
const exclusive = (fn: () => Promise<void>) => typeof navigator !== 'undefined' && 'locks' in navigator ? navigator.locks.request('myttem-field-sync', fn) : fn()

export function FieldSyncBridge() {
  useEffect(() => {
    let stopped = false
    let lastBody = ''
    let debounce: ReturnType<typeof setTimeout> | undefined
    const timers: ReturnType<typeof setInterval>[] = []
    let unsubscribe = () => {}

    const push = async (force = false) => {
      const snapshot = buildSnapshot(useStore.getState())
      const body = JSON.stringify({ ...snapshot, appliedSeq: readCursor(), sourceId: sourceId(), sourceRev: revisionFor(JSON.stringify(snapshot)) })
      if (!force && body === lastBody) return
      try {
        const r = await fetch('/api/field/snapshot', { method: 'PUT', headers, body })
        if (!r.ok) return
        lastBody = body
        const { accepted } = await r.json() as { accepted?: boolean }
        if (accepted === false && !warned) { warned = true; toast.warning('Another office browser is publishing to Myttem Field', { description: 'Phones show that browser\u2019s jobs. Edit something here to make this browser the one phones follow, or close the other one.', duration: 12000 }) }
        if (accepted !== false) warned = false
      } catch { /* offline: retried on next change or heartbeat */ }
    }

    const pull = () => exclusive(async () => {
      const after = readCursor()
      try {
        const r = await fetch(`/api/field/events?after=${after}`, { headers, cache: 'no-store' })
        if (!r.ok) return
        const data = await r.json() as { events: StoredFieldEvent[]; seq: number }
        if (data.seq < after) { writeCursor(0); return } // the sync server was reset: start again from its first event
        for (const ev of data.events) {
          if (stopped) return
          try { applyEventToOffice(ev) } catch (e) { console.error('[field-sync] could not apply', ev, e) }
          writeCursor(ev.seq)
        }
        if (data.events.length) await push()
      } catch { /* server unreachable: try again next tick */ }
    })

    const start = () => {
      if (stopped) return
      const schedule = () => { clearTimeout(debounce); debounce = setTimeout(() => void push(), 300) }
      unsubscribe = useStore.subscribe(schedule)
      void push(true).then(pull)
      timers.push(setInterval(() => void pull(), POLL_MS), setInterval(() => void push(true), HEARTBEAT_MS))
    }

    if (useStore.persist.hasHydrated()) start()
    const unhydrate = useStore.persist.onFinishHydration(() => { if (!timers.length) start() })
    return () => { stopped = true; unsubscribe(); unhydrate(); clearTimeout(debounce); timers.forEach(clearInterval) }
  }, [])
  return null
}
