'use client'

import { useEffect, useRef, useState } from 'react'
import { History, Pause, Play, Volume2, VolumeX, Zap } from 'lucide-react'
import { TimeEngine, type LabHud, type LabMode } from '@/components/lab/time-engine'
import { WorkshopSound } from '@/lib/workshop-sound'
import { useMotion } from './motion-provider'
import { SectionHeading } from './section-heading'

const TAP_DISTANCE = 10
const TAP_TIME = 350
const MIN_REWIND = 0.5

const formatSeconds = (s: number) => s.toFixed(1).replace('.', ',')

export function Lab() {
  const { motion } = useMotion()
  const [mode, setMode] = useState<LabMode>('run')
  const [frozen, setFrozen] = useState(false)
  const [canRewind, setCanRewind] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const [inView, setInView] = useState(false)

  const fieldRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<TimeEngine | null>(null)
  const soundRef = useRef<WorkshopSound | null>(null)
  const chargeFill = useRef<HTMLSpanElement>(null)
  const chargeText = useRef<HTMLSpanElement>(null)
  const tapeFill = useRef<HTMLSpanElement>(null)
  const tapeHead = useRef<HTMLSpanElement>(null)
  const tapeText = useRef<HTMLSpanElement>(null)
  const pointerRef = useRef<{ id: number; x: number; y: number; t: number } | null>(null)
  const keyPoint = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const field = fieldRef.current
    if (!canvas || !field) return

    let lastCan = false
    let lastFrozen = false
    const onHud = (hud: LabHud) => {
      const charge = Math.round(hud.charge * 100)
      if (chargeFill.current) chargeFill.current.style.transform = `scaleX(${hud.charge.toFixed(3)})`
      if (chargeText.current) chargeText.current.textContent = `${charge}%`
      const span = 7
      if (tapeFill.current) tapeFill.current.style.transform = `scaleX(${(hud.recorded / span).toFixed(3)})`
      if (tapeHead.current) {
        const pos = Math.max(0, hud.recorded - hud.back) / span
        tapeHead.current.style.left = `${(pos * 100).toFixed(2)}%`
        tapeHead.current.style.opacity = hud.mode === 'rewind' ? '1' : '0'
      }
      if (tapeText.current) {
        tapeText.current.textContent =
          hud.mode === 'rewind' ? `−${formatSeconds(hud.back)} с` : `${formatSeconds(hud.recorded)} с записи`
      }
      const can = hud.recorded >= MIN_REWIND
      if (can !== lastCan) {
        lastCan = can
        setCanRewind(can)
      }
      if (hud.frozen !== lastFrozen) {
        lastFrozen = hud.frozen
        setFrozen(hud.frozen)
      }
    }

    const engine = new TimeEngine(canvas, field.clientWidth, {
      onMode: (m) => {
        setMode(m)
        soundRef.current?.setSweep(m === 'rewind')
      },
      onHud,
      onPulse: (strength) => soundRef.current?.pulse(strength),
    })
    engineRef.current = engine

    const ro = new ResizeObserver(() => engine.resize(field.clientWidth, field.clientHeight))
    ro.observe(field)
    engine.resize(field.clientWidth, field.clientHeight)

    const io = new IntersectionObserver(([entry]) => {
      engine.setVisible(entry.isIntersecting)
      setInView(entry.isIntersecting)
    }, { threshold: 0.02 })
    io.observe(field)

    const onVis = () => engine.setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)

    return () => {
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      engine.destroy()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    engineRef.current?.setMotion(motion)
  }, [motion])

  useEffect(() => {
    soundRef.current?.setDrone(soundOn && inView && motion && mode === 'run')
  }, [soundOn, inView, motion, mode])

  useEffect(() => () => soundRef.current?.dispose(), [])

  const toggleSound = () => {
    if (!soundRef.current) soundRef.current = new WorkshopSound()
    const sound = soundRef.current
    if (sound.enabled) {
      sound.disable()
      setSoundOn(false)
    } else if (sound.enable()) {
      setSoundOn(true)
    }
  }

  const local = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = local(e)
    pointerRef.current = { id: e.pointerId, ...p, t: performance.now() }
    keyPoint.current = null
    engineRef.current?.setPointer(p)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || pointerRef.current?.id === e.pointerId) engineRef.current?.setPointer(local(e))
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerRef.current
    pointerRef.current = null
    const p = local(e)
    if (start && start.id === e.pointerId) {
      const moved = Math.hypot(p.x - start.x, p.y - start.y)
      if (moved < TAP_DISTANCE && performance.now() - start.t < TAP_TIME) engineRef.current?.pulseAt(p, 1)
    }
    if (e.pointerType !== 'mouse') engineRef.current?.setPointer(null)
  }

  const onPointerEnd = () => {
    pointerRef.current = null
    engineRef.current?.setPointer(null)
  }

  const togglePause = () => {
    const engine = engineRef.current
    if (!engine) return
    if (mode === 'pause') engine.resume()
    else engine.pause()
  }

  const toggleRewind = () => {
    const engine = engineRef.current
    if (!engine) return
    if (mode === 'rewind') engine.stopRewind()
    else engine.startRewind()
  }

  const pulse = () => engineRef.current?.pulseAt(keyPoint.current, 1)

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const engine = engineRef.current
    if (!engine) return
    if (e.code === 'KeyP') {
      e.preventDefault()
      togglePause()
      return
    }
    if (e.code === 'KeyR') {
      e.preventDefault()
      toggleRewind()
      return
    }
    const { w, h } = engine.size()
    const current = keyPoint.current ?? { x: w / 2, y: h / 2 - Math.min(w, h) * 0.2 }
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
      const next = { x: Math.min(w - 8, Math.max(8, current.x + dx)), y: Math.min(h - 8, Math.max(8, current.y + dy)) }
      keyPoint.current = next
      engine.setPointer(next)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      engine.pulseAt(keyPoint.current, 1)
    } else if (e.key === 'Escape') {
      keyPoint.current = null
      engine.setPointer(null)
    }
  }

  const running = motion && mode === 'run'
  let status = ''
  if (!motion) status = 'Анимация выключена в шапке — механизм застыл. Включите её, чтобы время снова пошло.'
  else if (mode === 'rewind') status = 'Время идёт назад — по сохранённым мгновениям.'
  else if (mode === 'pause') status = frozen ? 'Время остановлено. Следы света застыли.' : 'Время замедляется…'
  else if (!canRewind) status = 'Механизм записывает мгновения — перемотка станет доступна через секунду.'

  const buttonClass =
    'flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm text-foreground transition-colors hover:border-brass disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line aria-pressed:border-teal/70 aria-pressed:text-teal'

  return (
    <section id="lab" data-reveal className="relative z-10 px-5 py-28 md:px-10 md:py-44">
      <div className="mx-auto max-w-[90rem]">
        <div className="grid md:grid-cols-12">
          <div className="md:col-span-8 md:col-start-5">
            <SectionHeading numeral="IV" title="Лаборатория" />
            <div
              className="reveal mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2"
              style={{ '--d': 3 } as React.CSSProperties}
            >
              <h3 className="font-display text-3xl text-foreground md:text-4xl">Механизм времени</h3>
              <p id="lab-hint" className="max-w-md text-sm leading-relaxed text-muted-foreground md:text-base">
                Расколотый механизм копит энергию и собирает себя. Веди курсор — поле изгибается. Касание — импульс.
              </p>
            </div>
          </div>
        </div>

        <div className="reveal" style={{ '--d': 5 } as React.CSSProperties}>
          <div
            ref={fieldRef}
            tabIndex={0}
            role="group"
            aria-roledescription="интерактивная сцена"
            aria-label="Механизм времени"
            aria-describedby="lab-hint lab-keys"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerEnd}
            onPointerLeave={onPointerEnd}
            onKeyDown={onKeyDown}
            onBlur={() => {
              if (keyPoint.current) {
                keyPoint.current = null
                engineRef.current?.setPointer(null)
              }
            }}
            data-mode={motion ? mode : 'still'}
            className="lab-chamber relative h-[72svh] min-h-[420px] max-h-[760px] cursor-crosshair overflow-hidden rounded-sm"
          >
            <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block" />
            <div aria-hidden="true" className="lab-vignette pointer-events-none absolute inset-0" />
            <span aria-hidden="true" className="lab-corner left-3 top-3 border-l border-t" />
            <span aria-hidden="true" className="lab-corner right-3 top-3 border-r border-t" />
            <span aria-hidden="true" className="lab-corner bottom-3 left-3 border-b border-l" />
            <span aria-hidden="true" className="lab-corner bottom-3 right-3 border-b border-r" />

            <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-5 flex items-start justify-between gap-4 md:inset-x-8 md:top-7">
              <p className="font-display text-sm italic text-foreground/70 md:text-base">
                {mode === 'rewind' ? 'обратный ход' : frozen || !motion ? 'время стоит' : 'механизм дышит'}
              </p>
              <div className="w-28 text-right md:w-40">
                <p className="mb-1.5 flex items-baseline justify-end gap-2 text-[0.65rem] uppercase tracking-[0.24em] text-muted-foreground">
                  Заряд <span ref={chargeText} className="tabular-nums text-teal">30%</span>
                </p>
                <span className="block h-px w-full bg-line">
                  <span ref={chargeFill} className="lab-bar block h-px w-full origin-left bg-teal" style={{ transform: 'scaleX(0.3)' }} />
                </span>
              </div>
            </div>

            <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 bottom-5 md:inset-x-8 md:bottom-7">
              <div className="mb-2 flex items-baseline justify-between text-[0.65rem] uppercase tracking-[0.24em] text-muted-foreground">
                <span>Запись мгновений</span>
                <span ref={tapeText} className="tabular-nums text-foreground/80">
                  0,0 с записи
                </span>
              </div>
              <span className="relative block h-px w-full bg-line">
                <span ref={tapeFill} className="lab-bar absolute inset-0 origin-left bg-brass/70" style={{ transform: 'scaleX(0)' }} />
                <span
                  ref={tapeHead}
                  className="absolute -top-1.5 h-3.5 w-px bg-teal shadow-[0_0_8px_rgb(98_227_211/0.9)]"
                  style={{ left: '0%', opacity: 0 }}
                />
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
              <p id="lab-keys">
                Клавиатура: стрелки — точка притяжения, Enter — импульс, P — стоп, R — перемотка, Esc — отпустить.
              </p>
              <p role="status" aria-live="polite" className="min-h-4 text-teal">
                {status}
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Управление механизмом времени">
              <button
                type="button"
                onClick={pulse}
                disabled={!running}
                className="flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-colors hover:bg-teal disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-foreground"
              >
                <Zap className="size-3.5" aria-hidden="true" />
                Импульс
              </button>
              <button type="button" onClick={togglePause} disabled={!motion} className={buttonClass}>
                {mode === 'pause' ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
                {mode === 'pause' ? 'Продолжить' : 'Остановить время'}
              </button>
              <button
                type="button"
                onClick={toggleRewind}
                disabled={!motion || (!canRewind && mode !== 'rewind')}
                aria-pressed={mode === 'rewind'}
                className={buttonClass}
              >
                <History className="size-3.5" aria-hidden="true" />
                {mode === 'rewind' ? 'Вернуться в настоящее' : 'Перемотать назад'}
              </button>
              <button
                type="button"
                onClick={toggleSound}
                aria-pressed={soundOn}
                className="flex size-11 items-center justify-center rounded-full border border-line text-muted-foreground transition-colors hover:border-brass hover:text-foreground aria-pressed:border-teal/70 aria-pressed:text-teal"
                aria-label={soundOn ? 'Выключить звук механизма' : 'Включить звук механизма'}
                title={soundOn ? 'Выключить звук' : 'Включить звук'}
              >
                {soundOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
