'use client'
import { useCallback, useEffect, useRef } from 'react'

interface Props { value: string; onChange: (dataUrl: string) => void; disabled?: boolean; label: string }

/** Draws with a finger, stylus or mouse and stores the result as a PNG data URL. */
export function SignaturePad({ value, onChange, disabled, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const drew = useRef(false)

  const setup = useCallback(() => {
    const c = canvas.current
    if (!c) return
    const ratio = window.devicePixelRatio || 1
    const w = c.clientWidth
    const h = c.clientHeight
    if (c.width === Math.round(w * ratio) && c.height === Math.round(h * ratio)) return
    c.width = Math.round(w * ratio)
    c.height = Math.round(h * ratio)
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111'
    if (value) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0, w, h)
      img.src = value
    }
  }, [value])

  useEffect(() => { setup() }, [setup])
  useEffect(() => {
    const c = canvas.current
    if (!c || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setup())
    ro.observe(c)
    return () => ro.disconnect()
  }, [setup])

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const ctx = canvas.current!.getContext('2d')!
    const p = point(e)
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x + 0.01, p.y + 0.01)
    ctx.stroke()
  }
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const ctx = canvas.current!.getContext('2d')!
    const p = point(e)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    drew.current = true
  }
  const up = () => {
    if (!drawing.current) return
    drawing.current = false
    if (drew.current || !value) onChange(canvas.current!.toDataURL('image/png'))
  }
  const clear = () => {
    const c = canvas.current
    if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
    drew.current = false
    onChange('')
  }

  return (
    <div>
      <div className="pf-pad">
        <canvas ref={canvas} role="img" aria-label={`${label}, draw with a finger or stylus`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        {!value && !disabled && <span className="pf-pad-hint">Sign here</span>}
      </div>
      <div className="pf-pad-bar">
        <span>{value ? 'Signed' : 'Not signed yet'}</span>
        {!disabled && <button type="button" className="pf-link" onClick={clear} disabled={!value}>Clear</button>}
      </div>
    </div>
  )
}
