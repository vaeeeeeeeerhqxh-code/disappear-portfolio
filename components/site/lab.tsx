'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { History, Pause, Play, RotateCcw, RotateCw } from 'lucide-react'
import { advanceClockwork, CLOCKWORK_STEP, ClockworkHistory, createClockworkState, windClockwork } from '@/lib/clockwork-engine'
import { useMotion } from './motion-provider'
import { SectionHeading } from './section-heading'
import styles from './clockwork-lab.module.css'

type Mode = 'run' | 'pause' | 'rewind'
type Engine = { sync: () => void; wind: (degrees: number) => void; reset: () => void }
type GearSpec = { x: number; y: number; radius: number; teeth: number; phase: number }
const GEARS: GearSpec[] = [
  { x: 197, y: 177, radius: 66, teeth: 22, phase: 12.272727 },
  { x: 435, y: 185, radius: 54, teeth: 18, phase: 15 },
  { x: 205, y: 415, radius: 54, teeth: 18, phase: 15 },
  { x: 452, y: 432, radius: 78, teeth: 26, phase: 3.461538 },
]
const CHANNELS = [
  [197, 177, 281, 124, 359, 192, 320, 300],
  [435, 185, 513, 294, 407, 345, 320, 300],
  [205, 415, 139, 292, 235, 250, 320, 300],
  [452, 432, 329, 496, 276, 397, 320, 300],
]
const DOTS_PER_CHANNEL = 9

function gearPath(radius: number, teeth: number) {
  const points: string[] = []
  for (let i = 0; i < teeth; i++) {
    for (const [fraction, r] of [[0, radius - 7], [.19, radius - 7], [.3, radius + 5], [.7, radius + 5], [.81, radius - 7]] as const) {
      const angle = ((i + fraction) / teeth) * Math.PI * 2
      const x = Math.round(Math.cos(angle) * r * 1000) / 1000
      const y = Math.round(Math.sin(angle) * r * 1000) / 1000
      points.push(`${x.toFixed(3)},${y.toFixed(3)}`)
    }
  }
  return `M${points.join('L')}Z`
}

function channelPoint(p: number[], t: number) {
  const a = 1 - t
  return [a ** 3 * p[0] + 3 * a * a * t * p[2] + 3 * a * t * t * p[4] + t ** 3 * p[6],
    a ** 3 * p[1] + 3 * a * a * t * p[3] + 3 * a * t * t * p[5] + t ** 3 * p[7]]
}

function Gear({ spec, id, wheelRef, primary = false }: {
  spec: GearSpec; id: string; wheelRef: (node: SVGGElement | null) => void; primary?: boolean
}) {
  const { x, y, radius, teeth } = spec
  const spokes = primary ? 8 : 5
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={radius + 11} fill="#050b08" opacity=".75" filter={`url(#${id}-shadow)`} />
      <g ref={wheelRef} className={styles.gear}>
        <path d={gearPath(radius, teeth)} fill={`url(#${id}-brass)`} stroke="#b6a16b" strokeWidth=".8" />
        <circle r={radius - 13} fill={`url(#${id}-well)`} stroke="#292c1d" strokeWidth="4" />
        <circle r={radius - 17} fill="none" stroke="#a79154" strokeWidth=".65" opacity=".6" />
        {Array.from({ length: spokes }, (_, i) => (
          <g key={i} transform={`rotate(${i * (360 / spokes)})`}>
            <path d={`M-5 -9 L-9 ${-radius + 17} L9 ${-radius + 17} L5 -9 Z`} fill={`url(#${id}-brass)`} stroke="#8b794a" strokeWidth=".7" />
            <circle cy={-radius + 20} r="2.1" fill="#1d2318" stroke="#c3ad76" strokeWidth=".7" />
          </g>
        ))}
        <circle r={primary ? 47 : 20} fill={`url(#${id}-brass)`} stroke="#d3bd84" strokeWidth=".6" />
        <circle r={primary ? 39 : 13} fill="#17251c" stroke="#423d24" strokeWidth="3" />
        <path d="M-5 0 H5 M0 -5 V5" stroke="#a89460" strokeWidth="1.5" />
      </g>
      {!primary && <circle r="4" fill="#a7e0cb" opacity=".8" />}
    </g>
  )
}

export function Lab() {
  const { motion } = useMotion()
  const id = `chronolab-${useId().replace(/\W/g, '')}`
  const [mode, setMode] = useState<Mode>('run')
  const [hasHistory, setHasHistory] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const gearsRef = useRef<(SVGGElement | null)[]>([])
  const windingRef = useRef<SVGGElement>(null)
  const driveRef = useRef<SVGGElement | null>(null)
  const crystalRef = useRef<SVGGElement>(null)
  const haloRef = useRef<SVGCircleElement>(null)
  const dotsRef = useRef<(SVGCircleElement | null)[]>([])
  const energyFillRef = useRef<HTMLDivElement>(null)
  const energyMeterRef = useRef<HTMLDivElement>(null)
  const energyValueRef = useRef<HTMLSpanElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const modeRef = useRef<Mode>(mode)
  const motionRef = useRef(motion)
  const dragRef = useRef<{ pointer: number; angle: number } | null>(null)

  useEffect(() => {
    modeRef.current = mode
    motionRef.current = motion
    if (!motion || mode !== 'run') dragRef.current = null
    engineRef.current?.sync()
  }, [mode, motion])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let state = createClockworkState()
    const history = new ClockworkHistory()
    let raf = 0
    let last = 0
    let accumulator = 0
    let visible = false
    let historyReady = false
    let lastEnergy = -1

    const updateHistory = () => {
      const ready = history.length >= 60
      if (ready !== historyReady) { historyReady = ready; setHasHistory(ready) }
    }
    const draw = () => {
      driveRef.current?.setAttribute('transform', `rotate(${state.drive})`)
      GEARS.forEach((gear, i) => gearsRef.current[i]?.setAttribute('transform', `rotate(${-state.drive * 36 / gear.teeth + gear.phase})`))
      windingRef.current?.setAttribute('transform', `rotate(${state.winding} 320 300)`)
      const pulse = Math.sin(state.time * 2.2) * .025
      crystalRef.current?.setAttribute('transform', `translate(320 300) scale(${1 + pulse + state.energy * .045})`)
      haloRef.current?.setAttribute('opacity', String(.32 + state.energy * .5 + pulse))
      CHANNELS.forEach((channel, pathIndex) => {
        for (let i = 0; i < DOTS_PER_CHANNEL; i++) {
          const dot = dotsRef.current[pathIndex * DOTS_PER_CHANNEL + i]
          if (!dot) continue
          const t = (state.flow * (1 + pathIndex * .08) + i / DOTS_PER_CHANNEL) % 1
          const [x, y] = channelPoint(channel, t)
          dot.setAttribute('cx', String(x)); dot.setAttribute('cy', String(y))
          dot.setAttribute('opacity', String(Math.sin(t * Math.PI) * (.35 + state.energy * .65)))
          dot.setAttribute('r', String((i % 3 === 0 ? 2.2 : 1.15) + state.energy * .8))
        }
      })
      const percent = Math.round(state.energy * 100)
      if (percent !== lastEnergy) {
        lastEnergy = percent
        energyFillRef.current?.style.setProperty('transform', `scaleX(${state.energy})`)
        energyMeterRef.current?.setAttribute('aria-valuenow', String(percent))
        if (energyValueRef.current) energyValueRef.current.textContent = `${percent}%`
      }
    }
    const running = () => motionRef.current && visible && !document.hidden && modeRef.current !== 'pause'
    const tick = (now: number) => {
      raf = 0
      if (!running()) return
      accumulator += last ? Math.min((now - last) / 1000, .05) : CLOCKWORK_STEP
      last = now
      while (accumulator >= CLOCKWORK_STEP) {
        accumulator -= CLOCKWORK_STEP
        if (modeRef.current === 'rewind') {
          const previous = history.pop()
          if (previous) state = previous
          else { modeRef.current = 'run'; setMode('run'); accumulator = 0; break }
        } else {
          history.push(state)
          advanceClockwork(state)
        }
      }
      updateHistory()
      draw()
      raf = requestAnimationFrame(tick)
    }
    const sync = () => {
      if (running()) {
        if (!raf) { last = 0; accumulator = 0; raf = requestAnimationFrame(tick) }
      } else {
        cancelAnimationFrame(raf); raf = 0; last = 0; accumulator = 0
      }
    }
    engineRef.current = {
      sync,
      wind: (degrees) => {
        if (!motionRef.current || modeRef.current !== 'run' || !visible || document.hidden) return
        windClockwork(state, degrees)
        draw()
      },
      reset: () => {
        state = createClockworkState(); history.clear(); updateHistory(); draw()
        sync()
      },
    }
    draw()
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }, { threshold: .04 })
    observer.observe(stage)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      engineRef.current = null
    }
  }, [])

  const pointerAngle = (e: PointerEvent<SVGCircleElement>) => {
    const rect = stageRef.current!.getBoundingClientRect()
    return Math.atan2((e.clientY - rect.top) * 630 / rect.height - 300, (e.clientX - rect.left) * 640 / rect.width - 320) * 180 / Math.PI
  }
  const startWinding = (e: PointerEvent<SVGCircleElement>) => {
    if (!motion || mode !== 'run' || (e.pointerType === 'mouse' && e.button !== 0)) return
    if (e.pointerType === 'mouse') e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { pointer: e.pointerId, angle: pointerAngle(e) }
  }
  const moveWinding = (e: PointerEvent<SVGCircleElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointer !== e.pointerId || !motion || mode !== 'run') return
    const angle = pointerAngle(e)
    const delta = ((angle - drag.angle + 540) % 360) - 180
    drag.angle = angle
    engineRef.current?.wind(delta)
  }
  const stopWinding = () => { dragRef.current = null }
  const keyboardWind = (e: KeyboardEvent<SVGCircleElement>) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      engineRef.current?.wind(e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -20 : 35)
    }
  }
  const changeMode = (next: Mode) => {
    if (!motion) return
    modeRef.current = next; setMode(next); engineRef.current?.sync()
  }
  const reset = () => {
    // A reset never changes the global switch or resumes a locally paused mechanism.
    if (modeRef.current === 'rewind') { modeRef.current = 'run'; setMode('run') }
    engineRef.current?.reset()
  }
  const canWind = motion && mode === 'run'
  const canRewind = motion && (hasHistory || mode === 'rewind')
  const status = !motion ? 'Анимация выключена. Включить её можно в шапке сайта.'
    : mode === 'pause' ? 'Механизм остановлен. Время сохранено.'
      : mode === 'rewind' ? 'Возвращаем прожитые секунды…'
        : !hasHistory ? 'Механизм запоминает движение. Скоро можно будет вернуть время.'
          : 'Можно вернуть последние секунды — вместе с каждым оборотом и импульсом энергии.'

  return (
    <section id="lab" data-reveal className="relative z-10 px-5 py-28 md:px-10 md:py-44">
      <div className="mx-auto max-w-[90rem]">
        <div className="mx-auto max-w-[70rem]">
          <SectionHeading numeral="IV" title="Лаборатория" />
          <div className={`reveal ${styles.intro}`} style={{ '--d': 3 } as React.CSSProperties}>
            <div><p className={styles.eyebrow}>Интерактивный эксперимент</p><h3 className={styles.title}>Механизм времени</h3></div>
            <p className={styles.description}>Немного латуни, немного энергии.<br />И несколько секунд, которые можно вернуть.</p>
          </div>
          <div className="reveal" style={{ '--d': 5 } as React.CSSProperties}>
            <div className={styles.exhibit}>
              <div ref={stageRef} className={styles.stage} data-disabled={!canWind}>
                <svg className={styles.machine} viewBox="0 0 640 630" aria-label="Латунный механизм времени с заводным кольцом и светящимся ядром">
                  <defs>
                    <linearGradient id={`${id}-brass`} x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox">
                      <stop stopColor="#dcc58a" /><stop offset=".2" stopColor="#8d794a" /><stop offset=".45" stopColor="#514b30" /><stop offset=".7" stopColor="#b49c61" /><stop offset="1" stopColor="#343823" />
                    </linearGradient>
                    <linearGradient id={`${id}-rim`} x1=".2" y1="0" x2=".8" y2="1">
                      <stop stopColor="#c5b078" /><stop offset=".17" stopColor="#3f422b" /><stop offset=".5" stopColor="#918057" /><stop offset=".75" stopColor="#292f21" /><stop offset="1" stopColor="#b4a272" />
                    </linearGradient>
                    <radialGradient id={`${id}-well`}><stop stopColor="#18291e" /><stop offset=".72" stopColor="#101d16" /><stop offset="1" stopColor="#090f0b" /></radialGradient>
                    <radialGradient id={`${id}-halo`}><stop stopColor="#92f0d6" stopOpacity=".55" /><stop offset=".25" stopColor="#53bb9f" stopOpacity=".2" /><stop offset="1" stopColor="#53bb9f" stopOpacity="0" /></radialGradient>
                    <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#dafff0" /><stop offset=".45" stopColor="#7de8ce" /><stop offset="1" stopColor="#258d79" /></linearGradient>
                    <filter id={`${id}-shadow`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7" /></filter>
                    <filter id={`${id}-glow`} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                    <path id={`${id}-legend`} d="M87 300 A233 233 0 0 1 553 300" />
                  </defs>
                  <g aria-hidden="true">
                    <ellipse cx="320" cy="585" rx="210" ry="12" fill="#030906" opacity=".7" filter={`url(#${id}-shadow)`} />
                    <circle cx="320" cy="300" r="252" fill={`url(#${id}-well)`} stroke="#847449" strokeWidth="1" />
                    <circle cx="320" cy="300" r="249" fill="none" stroke="#263424" strokeWidth="12" />
                    <circle cx="320" cy="300" r="236" fill="none" stroke="#665c37" strokeWidth=".7" strokeDasharray="1 9" />
                    <path d="M152 129 L488 471 M148 462 L484 136" stroke="#b49c6130" strokeWidth="17" />
                    <path d="M152 129 L488 471 M148 462 L484 136" stroke="#171e14" strokeWidth="10" />
                    <path d="M204 93 Q318 64 438 99 M86 286 Q58 375 137 466 M502 465 Q574 384 554 298" fill="none" stroke="#807246" strokeWidth="4" />
                    <path d="M204 93 Q318 64 438 99 M86 286 Q58 375 137 466 M502 465 Q574 384 554 298" fill="none" stroke="#d7bc782b" strokeWidth="1" />
                    {GEARS.map((gear, i) => <Gear key={i} spec={gear} id={id} wheelRef={(node) => { gearsRef.current[i] = node }} />)}
                    <Gear spec={{ x: 320, y: 300, radius: 108, teeth: 36, phase: 0 }} id={id} primary wheelRef={(node) => { driveRef.current = node }} />
                    {CHANNELS.map((channel, i) => <g key={i}>
                      <path d={`M${channel[0]} ${channel[1]} C${channel.slice(2).join(' ')}`} fill="none" stroke="#030d09" strokeWidth="8" opacity=".8" />
                      <path d={`M${channel[0]} ${channel[1]} C${channel.slice(2).join(' ')}`} fill="none" stroke="#62bd9e" strokeWidth="1.2" opacity=".28" />
                      {Array.from({ length: DOTS_PER_CHANNEL }, (_, dot) => <circle key={dot} ref={(node) => { dotsRef.current[i * DOTS_PER_CHANNEL + dot] = node }} r="1.5" fill="#a9f8dc" />)}
                    </g>)}
                    <circle ref={haloRef} cx="320" cy="300" r="110" fill={`url(#${id}-halo)`} />
                    <g transform="translate(320 300)">
                      <circle r="68" fill="#07120d" stroke={`url(#${id}-brass)`} strokeWidth="6" />
                      <circle r="58" fill="#12251d" stroke="#51745a" strokeWidth=".8" />
                      {[0, 60, 120, 180, 240, 300].map((a) => <g key={a} transform={`rotate(${a})`}><path d="M-5 -69 L-4 -55 L4 -55 L5 -69" fill={`url(#${id}-brass)`} /><circle cy="-63" r="1.8" fill="#182318" /></g>)}
                    </g>
                    <g ref={crystalRef} transform="translate(320 300)" filter={`url(#${id}-glow)`}>
                      <path d="M0 -36 L31 -18 L31 18 L0 36 L-31 18 L-31 -18 Z" fill="#255448" stroke="#b3f5df" strokeWidth=".8" />
                      <path d="M0 -36 L31 -18 L0 0 L-31 -18 Z" fill={`url(#${id}-glass)`} />
                      <path d="M-31 -18 L0 0 L0 36 L-31 18 Z" fill="#4db79c" opacity=".9" />
                      <path d="M31 -18 L0 0 L0 36 L31 18 Z" fill="#1e7d6d" />
                      <path d="M0 -36 V0 M-31 18 L0 0 L31 18 M0 0 V36" fill="none" stroke="#d3ffef" strokeWidth=".9" opacity=".85" />
                      <circle r="3.5" fill="#d8ffea" />
                    </g>
                    <g ref={windingRef}>
                      <circle cx="320" cy="300" r="269" fill="none" stroke="#030a06" strokeWidth="23" />
                      <circle cx="320" cy="300" r="269" fill="none" stroke={`url(#${id}-rim)`} strokeWidth="17" />
                      <circle cx="320" cy="300" r="278" fill="none" stroke="#c2b27b" strokeWidth=".8" opacity=".65" />
                      <circle cx="320" cy="300" r="261" fill="none" stroke="#9c8a57" strokeWidth=".8" />
                      {Array.from({ length: 90 }, (_, i) => <path key={i} d={`M320 ${i % 5 === 0 ? 24 : 28} V${i % 5 === 0 ? 41 : 35}`} transform={`rotate(${i * 4} 320 300)`} stroke={i % 5 === 0 ? '#c7b37b' : '#2e3927'} strokeWidth={i % 5 === 0 ? 1.5 : 1} />)}
                      {[22, 142, 262].map((a) => <g key={a} transform={`rotate(${a} 320 300)`}><rect x="309" y="20" width="22" height="24" rx="3" fill={`url(#${id}-brass)`} stroke="#ccb983" strokeWidth=".8" /><path d="M314 26 H326 M314 31 H326 M314 36 H326" stroke="#36432c" strokeWidth="1.2" /></g>)}
                    </g>
                    <text className={styles.engraving}><textPath href={`#${id}-legend`} startOffset="50%" textAnchor="middle">ПОВЕРНИ КОЛЬЦО · ЗАПУСТИ ЭНЕРГИЮ</textPath></text>
                    <path d="M298 606 H342 M320 599 V613" stroke="#aa9563" strokeWidth=".7" opacity=".7" />
                  </g>
                  <circle className={styles.windTarget} cx="320" cy="300" r="269" tabIndex={motion ? 0 : -1} role="button" aria-disabled={!canWind} aria-label="Заводное кольцо. Перетащите или нажмите стрелки, чтобы завести механизм" aria-describedby="clockwork-help clockwork-keys" onPointerDown={startWinding} onPointerMove={moveWinding} onPointerUp={stopWinding} onPointerCancel={stopWinding} onLostPointerCapture={stopWinding} onKeyDown={keyboardWind} />
                </svg>
              </div>
              <div className={styles.energy}>
                <span>Запас хода</span>
                <div ref={energyMeterRef} className={styles.energyTrack} role="meter" aria-label="Запас энергии механизма" aria-valuemin={0} aria-valuemax={100} aria-valuenow={42}><div ref={energyFillRef} className={styles.energyFill} /></div>
                <span ref={energyValueRef} className={styles.energyValue} aria-hidden="true">42%</span>
              </div>
            </div>
            <div className={styles.controls} role="group" aria-label="Управление механизмом времени">
              <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!canWind} onClick={() => engineRef.current?.wind(60)}><RotateCw size={15} aria-hidden="true" />Завести</button>
              <button type="button" className={styles.button} disabled={!motion} onClick={() => changeMode(mode === 'pause' ? 'run' : 'pause')}>{mode === 'pause' ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}{mode === 'pause' ? 'Продолжить' : 'Пауза'}</button>
              <button type="button" className={`${styles.button} ${mode === 'rewind' ? styles.active : ''}`} disabled={!canRewind} aria-describedby={!hasHistory ? 'clockwork-status' : undefined} onClick={() => changeMode(mode === 'rewind' ? 'run' : 'rewind')}><History size={15} aria-hidden="true" />{mode === 'rewind' ? 'Остановить возврат' : 'Вернуть время'}</button>
              <button type="button" className={styles.button} onClick={reset}><RotateCcw size={15} aria-hidden="true" />Сбросить</button>
            </div>
            <p id="clockwork-help" className={styles.help}>Вращай внешнее кольцо или нажми «Завести». Шестерни ускорятся, а ядро наполнится энергией.</p>
            <p id="clockwork-status" role="status" aria-live="polite" className={styles.status}>{status}</p>
            <p id="clockwork-keys" className={styles.keys}>Кольцо доступно с клавиатуры: Tab — выбрать, стрелки или Enter — повернуть.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
