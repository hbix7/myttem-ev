'use client'
import { useEffect } from 'react'
import { useStore } from '@/lib/store'
import { useInstallFormStore } from '@/lib/store/installforms'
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
const exclusive = (fn: () => Promise<void>) => typeof navigator !== 'undefined' && 'locks' in navigator ? navigator.locks.request('myttem-field-sync', fn) : fn()

export function FieldSyncBridge() {
  useEffect(() => {
    let stopped = false
    let lastBody = ''
    let debounce: ReturnType<typeof setTimeout> | undefined
    const timers: ReturnType<typeof setInterval>[] = []
    let unsubscribe = () => {}

    const push = async (force = false) => {
      const body = JSON.stringify({ ...buildSnapshot(useStore.getState()), appliedSeq: readCursor() })
      if (!force && body === lastBody) return
      try { const r = await fetch('/api/field/snapshot', { method: 'PUT', headers, body }); if (r.ok) lastBody = body } catch { /* offline: retried on next change or heartbeat */ }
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
      const unStore = useStore.subscribe(schedule)
      const unForms = useInstallFormStore.subscribe(schedule)
      unsubscribe = () => { unStore(); unForms() }
      void push(true).then(pull)
      timers.push(setInterval(() => void pull(), POLL_MS), setInterval(() => void push(true), HEARTBEAT_MS))
    }

    if (useStore.persist.hasHydrated()) start()
    const unhydrate = useStore.persist.onFinishHydration(() => { if (!timers.length) start() })
    return () => { stopped = true; unsubscribe(); unhydrate(); clearTimeout(debounce); timers.forEach(clearInterval) }
  }, [])
  return null
}
