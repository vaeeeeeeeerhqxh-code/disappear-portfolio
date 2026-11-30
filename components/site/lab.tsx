'use client'

import { useEffect, useRef, useState } from 'react'
import { History, Pause, Play, RotateCcw } from 'lucide-react'
import { useMotion } from './motion-provider'
import { SectionHeading } from './section-heading'

type Mode = 'run' | 'pause' | 'rewind'

type Engine = {
  sync: () => void
  pulseAt: (x: number, y: number) => void
  setAttractor: (point: { x: number; y: number } | null) => void
  getAttractor: () => { x: number; y: number } | null
  size: () => { w: number; h: number }
  reset: () => void
}

const HISTORY_LIMIT = 180
const HISTORY_MIN = 15
const TAP_DISTANCE = 10
const TAP_TIME = 350

export function Lab() {
  const { motion } = useMotion()
  const [mode, setMode] = useState<Mode>('run')
  const [hasHistory, setHasHistory] = useState(false)
  const [keyboardActive, setKeyboardActive] = useState(false)

  const fieldRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const modeRef = useRef<Mode>(mode)
  const motionRef = useRef(motion)
  const pointerRef = useRef<{ id: number; x: number; y: number; t: number; type: string } | null>(null)

  useEffect(() => {
    modeRef.current = mode
    motionRef.current = motion
    engineRef.current?.sync()
  }, [mode, motion])

  useEffect(() => {
    const canvas = canvasRef.current
    const field = fieldRef.current
    if (!canvas || !field) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let w = 0
    let h = 0
    let dpr = 1
    let count = 0
    let pos = new Float32Array(0)
    let prev = new Float32Array(0)
    let vel = new Float32Array(0)
    let r0 = new Float32Array(0)
    let spin = new Float32Array(0)
    let history: Float32Array[] = []
    let pool: Float32Array[] = []
    let frame = 0
    let raf = 0
    let last = 0
    let visible = false
    let attractor: { x: number; y: number } | null = null
    let pulses: { x: number; y: number; t: number }[] = []
    let historyFlag = false

    const flagHistory = (value: boolean) => {
      if (value === historyFlag) return
      historyFlag = value
      setHasHistory(value)
    }

    const seed = () => {
      count = w < 640 ? 360 : 900
      pos = new Float32Array(count * 2)
      prev = new Float32Array(count * 2)
      vel = new Float32Array(count * 2)
      r0 = new Float32Array(count)
      spin = new Float32Array(count)
      const base = Math.min(w, h)
      const cx = w / 2
      const cy = h / 2
      for (let i = 0; i < count; i++) {
        const r = base * (0.1 + Math.pow(Math.random(), 0.75) * 0.38)
        const a = Math.random() * Math.PI * 2
        pos[i * 2] = prev[i * 2] = cx + Math.cos(a) * r
        pos[i * 2 + 1] = prev[i * 2 + 1] = cy + Math.sin(a) * r
        r0[i] = r
        spin[i] = 0.55 + Math.random() * 0.7
      }
      history.forEach((s) => pool.push(s))
      history = []
      pulses = []
      flagHistory(false)
    }

    const step = (k: number) => {
      const cx = w / 2
      const cy = h / 2
      const relax = Math.min(0.04 * k, 0.2)
      for (let i = 0; i < count; i++) {
        const ix = i * 2
        const iy = ix + 1
        const x = pos[ix]
        const y = pos[iy]
        const dx = x - cx
        const dy = y - cy
        const d = Math.hypot(dx, dy) || 1
        const nx = dx / d
        const ny = dy / d
        const s = spin[i] * (1.1 + 70 / (d + 40))
        const radial = (r0[i] - d) * 0.012
        const tvx = -ny * s + nx * radial
        const tvy = nx * s + ny * radial
        let vx = vel[ix] + (tvx - vel[ix]) * relax
        let vy = vel[iy] + (tvy - vel[iy]) * relax
        if (attractor) {
          const ax = attractor.x - x
          const ay = attractor.y - y
          const ad2 = ax * ax + ay * ay
          const ad = Math.sqrt(ad2) || 1
          const f = (2600 / (ad2 + 3600)) * k
          vx += (ax / ad) * f
          vy += (ay / ad) * f
        }
        if (d < 10) {
          vx += nx * 0.8
          vy += ny * 0.8
        }
        vel[ix] = vx
        vel[iy] = vy
        prev[ix] = x
        prev[iy] = y
        pos[ix] = x + vx * k
        pos[iy] = y + vy * k
      }
    }

    const record = () => {
      frame++
      if (frame % 2) return
      let snap = pool.pop()
      if (!snap || snap.length !== count * 4) snap = new Float32Array(count * 4)
      snap.set(pos, 0)
      snap.set(vel, count * 2)
      history.push(snap)
      if (history.length > HISTORY_LIMIT) {
        const old = history.shift()
        if (old) pool.push(old)
      }
      flagHistory(history.length >= HISTORY_MIN)
    }

    const rewindStep = () => {
      const snap = history.pop()
      if (!snap) {
        modeRef.current = 'run'
        setMode('run')
        flagHistory(false)
        return
      }
      prev.set(pos)
      pos.set(snap.subarray(0, count * 2))
      vel.set(snap.subarray(count * 2))
      pool.push(snap)
      if (history.length === 0) flagHistory(false)
    }

    const draw = (fade = true) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (fade) {
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = 'rgba(0,0,0,0.16)'
        ctx.fillRect(0, 0, w, h)
      } else {
        ctx.clearRect(0, 0, w, h)
      }
      ctx.globalCompositeOperation = 'source-over'

      const rewinding = modeRef.current === 'rewind'
      ctx.beginPath()
      for (let i = 0; i < count; i++) {
        ctx.moveTo(prev[i * 2], prev[i * 2 + 1])
        ctx.lineTo(pos[i * 2], pos[i * 2 + 1])
      }
      ctx.lineWidth = 1
      ctx.strokeStyle = rewinding ? 'rgba(98,227,211,0.3)' : 'rgba(192,154,92,0.34)'
      ctx.stroke()

      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = 'rgba(98,227,211,0.78)'
      ctx.beginPath()
      for (let i = 0; i < count; i++) ctx.rect(pos[i * 2] - 0.8, pos[i * 2 + 1] - 0.8, 1.6, 1.6)
      ctx.fill()

      const cx = w / 2
      const cy = h / 2
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 46)
      glow.addColorStop(0, 'rgba(98,227,211,0.55)')
      glow.addColorStop(0.35, 'rgba(98,227,211,0.14)')
      glow.addColorStop(1, 'rgba(98,227,211,0)')
      ctx.fillStyle = glow
      ctx.fillRect(cx - 46, cy - 46, 92, 92)
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#e8e1cc'
      ctx.beginPath()
      ctx.arc(cx, cy, 3, 0, Math.PI * 2)
      ctx.fill()

      for (const p of pulses) {
        ctx.strokeStyle = `rgba(98,227,211,${(1 - p.t) * 0.7})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(p.x, p.y, 12 + p.t * 220, 0, Math.PI * 2)
        ctx.stroke()
      }

      if (attractor) {
        ctx.strokeStyle = 'rgba(192,154,92,0.8)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(attractor.x, attractor.y, 10, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    const shouldRun = () => motionRef.current && visible && !document.hidden && modeRef.current !== 'pause'

    const tick = (t: number) => {
      raf = 0
      if (!shouldRun()) return
      const k = last ? Math.min((t - last) / 16.67, 2.5) : 1
      last = t
      if (modeRef.current === 'rewind') rewindStep()
      else {
        step(k)
        record()
      }
      pulses = pulses.filter((p) => (p.t += 0.018 * k) < 1)
      draw()
      raf = requestAnimationFrame(tick)
    }

    const sync = () => {
      if (shouldRun()) {
        if (!raf) {
          last = 0
          raf = requestAnimationFrame(tick)
        }
      } else if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const resize = () => {
      const rect = field.getBoundingClientRect()
      const nw = Math.max(1, Math.round(rect.width))
      const nh = Math.max(1, Math.round(rect.height))
      if (nw === w && nh === h) return
      const first = w === 0
      const sx = nw / (w || nw)
      const sy = nh / (h || nh)
      w = nw
      h = nh
      dpr = Math.min(window.devicePixelRatio || 1, w < 640 ? 1.5 : 1.75)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      attractor = null
      if (first || count !== (w < 640 ? 360 : 900)) seed()
      else {
        for (let i = 0; i < count; i++) {
          pos[i * 2] = prev[i * 2] = pos[i * 2] * sx
          pos[i * 2 + 1] = prev[i * 2 + 1] = pos[i * 2 + 1] * sy
          r0[i] *= Math.min(sx, sy)
        }
        history.forEach((s) => pool.push(s))
        history = []
        flagHistory(false)
      }
      draw(false)
    }

    const ro = new ResizeObserver(resize)
    ro.observe(field)
    resize()

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        sync()
      },
      { threshold: 0.05 },
    )
    io.observe(field)
    document.addEventListener('visibilitychange', sync)

    engineRef.current = {
      sync,
      pulseAt: (x, y) => {
        pulses.push({ x, y, t: 0 })
        for (let i = 0; i < count; i++) {
          const dx = pos[i * 2] - x
          const dy = pos[i * 2 + 1] - y
          const d = Math.hypot(dx, dy) || 1
          const mag = 9 * Math.exp(-d / 140)
          vel[i * 2] += (dx / d) * mag
          vel[i * 2 + 1] += (dy / d) * mag
        }
        if (!shouldRun()) draw(false)
      },
      setAttractor: (point) => {
        attractor = point
        if (!shouldRun()) draw(false)
      },
      getAttractor: () => attractor,
      size: () => ({ w, h }),
      reset: () => {
        seed()
        attractor = null
        draw(false)
      },
    }

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      engineRef.current = null
    }
  }, [])

  const local = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = local(e)
    pointerRef.current = { id: e.pointerId, ...p, t: performance.now(), type: e.pointerType }
    setKeyboardActive(false)
    engineRef.current?.setAttractor(p)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || pointerRef.current?.id === e.pointerId) {
      engineRef.current?.setAttractor(local(e))
    }
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerRef.current
    pointerRef.current = null
    const p = local(e)
    if (start && start.id === e.pointerId) {
      const moved = Math.hypot(p.x - start.x, p.y - start.y)
      if (moved < TAP_DISTANCE && performance.now() - start.t < TAP_TIME) engineRef.current?.pulseAt(p.x, p.y)
    }
    if (e.pointerType !== 'mouse') engineRef.current?.setAttractor(null)
  }

  const onPointerEnd = () => {
    pointerRef.current = null
    engineRef.current?.setAttractor(null)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const engine = engineRef.current
    if (!engine) return
    const { w, h } = engine.size()
    const current = engine.getAttractor() ?? { x: w / 2, y: h / 2 - Math.min(w, h) * 0.22 }
    const delta = e.shiftKey ? 64 : 24
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-delta, 0],
      ArrowRight: [delta, 0],
      ArrowUp: [0, -delta],
      ArrowDown: [0, delta],
    }
    if (e.key in moves) {
      e.preventDefault()
      const [dx, dy] = moves[e.key]
      setKeyboardActive(true)
      engine.setAttractor({
        x: Math.min(w - 8, Math.max(8, current.x + dx)),
        y: Math.min(h - 8, Math.max(8, current.y + dy)),
      })
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      engine.pulseAt(current.x, current.y)
    } else if (e.key === 'Escape') {
      setKeyboardActive(false)
      engine.setAttractor(null)
    }
  }

  const togglePause = () => setMode((m) => (m === 'pause' ? 'run' : 'pause'))
  const toggleRewind = () => setMode((m) => (m === 'rewind' ? 'run' : 'rewind'))
  const reset = () => {
    setMode('run')
    engineRef.current?.reset()
  }

  const canRewind = motion && (hasHistory || mode === 'rewind')

  let status = ''
  if (!motion) status = 'Анимация выключена в шапке — поле остановлено. Включите её там, чтобы поток снова пошёл.'
  else if (mode === 'rewind') status = 'Время идёт назад…'
  else if (mode === 'pause') status = 'Поле на паузе.'
  else if (!hasHistory) status = 'История ещё не накоплена — перемотка станет доступна через мгновение.'

  const buttonClass =
    'flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm text-foreground transition-colors hover:border-brass disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line'

  return (
    <section id="lab" data-reveal className="relative z-10 px-5 py-28 md:px-10 md:py-44">
      <div className="mx-auto grid max-w-[90rem] md:grid-cols-12">
        <div className="md:col-span-8 md:col-start-5">
          <SectionHeading numeral="IV" title="Лаборатория" />

          <div className="reveal mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2" style={{ '--d': 3 } as React.CSSProperties}>
            <h3 className="font-display text-3xl text-foreground md:text-4xl">Поле времени</h3>
            <p id="lab-hint" className="text-sm text-muted-foreground md:text-base">
              Притягивай частицы. Создавай импульсы. Возвращай время
            </p>
          </div>

          <div className="reveal" style={{ '--d': 5 } as React.CSSProperties}>
            <div
              ref={fieldRef}
              tabIndex={0}
              role="group"
              aria-roledescription="интерактивное поле"
              aria-label="Поле времени"
              aria-describedby="lab-hint lab-keys"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerEnd}
              onPointerLeave={onPointerEnd}
              onKeyDown={onKeyDown}
              onBlur={() => keyboardActive && (setKeyboardActive(false), engineRef.current?.setAttractor(null))}
              className="lab-field relative h-[62svh] min-h-[380px] max-h-[680px] cursor-crosshair overflow-hidden rounded-sm border border-line"
            >
              <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block" />
            </div>

            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1 text-xs text-muted-foreground">
                <p id="lab-keys">С клавиатуры: стрелки двигают точку притяжения, Enter — импульс, Esc — отпустить.</p>
                <p role="status" aria-live="polite" className="min-h-4 text-teal">
                  {status}
                </p>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Управление полем времени">
                <button type="button" onClick={togglePause} disabled={!motion} className={buttonClass}>
                  {mode === 'pause' ? (
                    <Play className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Pause className="size-3.5" aria-hidden="true" />
                  )}
                  {mode === 'pause' ? 'Продолжить' : 'Пауза'}
                </button>
                <button
                  type="button"
                  onClick={toggleRewind}
                  disabled={!canRewind}
                  aria-describedby={!canRewind && motion ? 'lab-no-history' : undefined}
                  className={buttonClass}
                >
                  <History className="size-3.5" aria-hidden="true" />
                  {mode === 'rewind' ? 'Остановить перемотку' : 'Назад во времени'}
                </button>
                <span id="lab-no-history" className="sr-only">
                  История движения пока пуста
                </span>
                <button type="button" onClick={reset} className={buttonClass}>
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Сбросить
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
