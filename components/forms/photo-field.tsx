'use client'
import { useRef, useState } from 'react'
import { MAX_PHOTOS, photoList } from '@/lib/fieldsync/forms'

interface Props { value: string; onChange: (json: string) => void; disabled?: boolean; label: string }

/** Shrinks a picture so nine of them stay small enough to sync from a phone. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * scale)
    c.height = Math.round(img.naturalHeight * scale)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.6)
  } finally { URL.revokeObjectURL(url) }
}

export function PhotoField({ value, onChange, disabled, label }: Props) {
  const list = photoList(value)
  const camera = useRef<HTMLInputElement>(null)
  const upload = useRef<HTMLInputElement>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const full = list.length >= MAX_PHOTOS

  const add = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setNote('')
    const room = MAX_PHOTOS - list.length
    const picked = Array.from(files).filter(f => f.type.startsWith('image/')).slice(0, room)
    if (files.length > room) setNote(`Only ${MAX_PHOTOS} photos fit. ${files.length - room} skipped.`)
    try {
      const next = [...list]
      for (const f of picked) next.push(await shrink(f))
      onChange(JSON.stringify(next))
    } catch { setNote('One of the photos could not be read.') }
    setBusy(false)
    if (camera.current) camera.current.value = ''
    if (upload.current) upload.current.value = ''
  }

  const remove = (i: number) => { const next = list.filter((_, k) => k !== i); onChange(next.length ? JSON.stringify(next) : '') }

  return (
    <div className="pf-photos">
      {list.length > 0 && (
        <div className="pf-thumbs">
          {list.map((src, i) => (
            <div key={i} className="pf-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src || '/placeholder.svg'} alt={`${label} ${i + 1}`} />
              {!disabled && <button type="button" aria-label={`Remove ${label} ${i + 1}`} onClick={() => remove(i)}>×</button>}
            </div>
          ))}
        </div>
      )}
      {!disabled && (
        <div className="pf-photo-actions">
          <button type="button" className="pf-btn" disabled={full || busy} onClick={() => camera.current?.click()}>Take photo</button>
          <button type="button" className="pf-btn" disabled={full || busy} onClick={() => upload.current?.click()}>Upload</button>
          <span className="pf-hint">{busy ? 'Adding…' : `${list.length} of ${MAX_PHOTOS}`}</span>
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={e => void add(e.target.files)} />
          <input ref={upload} type="file" accept="image/*" multiple hidden onChange={e => void add(e.target.files)} />
        </div>
      )}
      {note && <p className="pf-error" role="status">{note}</p>}
    </div>
  )
}
