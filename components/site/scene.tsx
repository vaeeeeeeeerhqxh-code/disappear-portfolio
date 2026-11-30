'use client'

import { useEffect, useRef, useState } from 'react'
import { DialFace } from './dial-face'
import { useMotion } from './motion-provider'
import { SECTIONS } from '@/lib/content'

type Pose = { x: number; y: number; s: number; o: number }

// One pose per section: where the dial rests while that section is read.
const DESKTOP: Pose[] = [
  { x: 0.7, y: 0.53, s: 1, o: 1 },
  { x: 0.2, y: 0.52, s: 0.62, o: 0.55 },
  { x: 0.86, y: 0.5, s: 0.5, o: 0.45 },
  { x: 0.16, y: 0.55, s: 0.56, o: 0.42 },
  { x: 0.9, y: 0.22, s: 0.3, o: 0.65 },
  { x: 0.5, y: 0.52, s: 1.2, o: 0.22 },
]

const MOBILE: Pose[] = [
  { x: 0.5, y: 0.34, s: 0.92, o: 0.9 },
  { x: 0.86, y: 0.9, s: 0.24, o: 0.75 },
  { x: 0.86, y: 0.9, s: 0.24, o: 0.75 },
  { x: 0.86, y: 0.9, s: 0.24, o: 0.75 },
  { x: 0.86, y: 0.9, s: 0.24, o: 0.75 },
  { x: 0.5, y: 0.5, s: 1, o: 0.16 },
]

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const smooth = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const SPIN_STEP = 360 / SECTIONS.length

export function Scene({ farImage }: { farImage: string }) {
  const { motion } = useMotion()
  const [heroActive, setHeroActive] = useState(true)

  const wrap = useRef<HTMLDivElement>(null)
  const tilt = useRef<HTMLDivElement>(null)
  const far = useRef<HTMLDivElement>(null)
  const fogA = useRef<HTMLDivElement>(null)
  const fogB = useRef<HTMLDivElement>(null)
  const arc = useRef<SVGCircleElement>(null)
  const ringOuter = useRef<SVGGElement>(null)
  const ringInner = useRef<SVGGElement>(null)
  const sweep = useRef<SVGGElement>(null)
  const hand = useRef<SVGGElement>(null)
  const core = useRef<SVGGElement>(null)
  const rewind = useRef({ target: 0 })

  useEffect(() => {
    const sections = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    const hero = document.getElementById('top')
    const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-nav]'))
    const marks = Array.from(document.querySelectorAll<SVGTextElement>('[data-mark]'))

    let anchors: number[] = []
    let vw = window.innerWidth
    let vh = window.innerHeight
    let mobile = vw < 768
    let size = 0

    const measure = () => {
      vw = window.innerWidth
      vh = window.innerHeight
      mobile = vw < 768
      size = mobile ? Math.min(vw * 1.02, vh * 0.62) : Math.min(vh * 0.92, vw * 0.6)
      if (wrap.current) {
        wrap.current.style.width = `${size}px`
        wrap.current.style.height = `${size}px`
      }
      anchors = sections.map((el, i) => (i === 0 ? 0 : el.offsetTop - vh * 0.45))
    }

    const targetF = () => {
      const y = window.scrollY
      const last = anchors.length - 1
      if (last < 1) return 0
      if (y >= anchors[last]) return last
      let i = 0
      while (i < last && y >= anchors[i + 1]) i++
      const local = clamp((y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]))
      const eased = i === 0 ? smooth(local) : smooth(clamp((local - 0.5) / 0.5))
      return i + eased
    }

    measure()
    let current = targetF()
    let spin = 0
    let tiltX = 0
    let tiltY = 0
    let active = -1
    let raf = 0
    let last = performance.now()
    let sweepAngle = 0
    let visible = !document.hidden

    const render = (raw: number, time: number) => {
      const poses = mobile ? MOBILE : DESKTOP
      const f = Number.isFinite(raw) ? clamp(raw, 0, poses.length - 1) : 0
      const i = Math.floor(f)
      const t = f - i
      const a = poses[Math.min(i, poses.length - 1)]
      const b = poses[Math.min(i + 1, poses.length - 1)]
      const x = lerp(a.x, b.x, t) * vw - size / 2
      const y = lerp(a.y, b.y, t) * vh - size / 2
      const s = lerp(a.s, b.s, t)
      const o = lerp(a.o, b.o, t)

      if (wrap.current) {
        wrap.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`
        wrap.current.style.opacity = o.toFixed(3)
      }
      if (tilt.current) {
        tilt.current.style.transform = `perspective(1400px) rotateX(${tiltY.toFixed(2)}deg) rotateY(${tiltX.toFixed(2)}deg)`
      }

      const handAngle = f * SPIN_STEP + spin
      hand.current?.setAttribute('transform', `rotate(${handAngle.toFixed(2)})`)
      ringOuter.current?.setAttribute('transform', `rotate(${(-f * 22 - spin * 0.4).toFixed(2)})`)
      ringInner.current?.setAttribute('transform', `rotate(${(f * 38 + spin * 0.7).toFixed(2)})`)
      sweep.current?.setAttribute('transform', `rotate(${sweepAngle.toFixed(2)})`)
      arc.current?.setAttribute('stroke-dasharray', `${(f * SPIN_STEP).toFixed(2)} 360`)
      const pulse = motion ? 0.85 + Math.sin(time / 900) * 0.15 : 1
      core.current?.setAttribute('opacity', pulse.toFixed(3))

      const far01 = clamp(f)
      if (far.current) {
        far.current.style.transform = `translate3d(0, ${(-window.scrollY * 0.06).toFixed(1)}px, 0) scale(${(1.04 + far01 * 0.06).toFixed(3)})`
        far.current.style.opacity = (0.85 - far01 * 0.55).toFixed(3)
      }
      if (fogA.current) fogA.current.style.transform = `translate3d(${(f * -6).toFixed(2)}%, ${(-f * 6).toFixed(2)}vh, 0)`
      if (fogB.current) fogB.current.style.transform = `translate3d(${(f * 5).toFixed(2)}%, ${(f * 4).toFixed(2)}vh, 0)`

      hero?.style.setProperty('--hp', motion ? clamp(f).toFixed(3) : '0')

      const nextActive = Math.min(SECTIONS.length - 1, Math.floor(f + 0.5))
      if (nextActive !== active) {
        active = nextActive
        marks.forEach((m, idx) => {
          m.setAttribute('fill', idx === active ? '#62e3d3' : '#c09a5c')
          m.setAttribute('opacity', idx === active ? '1' : '0.55')
        })
        navLinks.forEach((link) => {
          if (link.dataset.nav === SECTIONS[active].id) link.setAttribute('aria-current', 'true')
          else link.removeAttribute('aria-current')
        })
        setHeroActive(active === 0)
      }
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const k = 1 - Math.exp(-dt * 7)
      current += (targetF() - current) * k
      spin += (rewind.current.target - spin) * (1 - Math.exp(-dt * 2.2))
      sweepAngle = (sweepAngle + dt * 12) % 360
      render(current, now)
      raf = visible ? requestAnimationFrame(tick) : 0
    }

    const onPointer = (e: PointerEvent) => {
      if (mobile || e.pointerType !== 'mouse') return
      tiltX = ((e.clientX / vw) - 0.5) * 10
      tiltY = -((e.clientY / vh) - 0.5) * 8
    }

    const onVisibility = () => {
      visible = !document.hidden
      if (visible && motion && !raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    const onResize = () => {
      measure()
      if (!motion) render(0, 0)
    }

    measure()

    if (motion) {
      raf = requestAnimationFrame(tick)
      window.addEventListener('pointermove', onPointer, { passive: true })
      document.addEventListener('visibilitychange', onVisibility)
    } else {
      tiltX = 0
      tiltY = 0
      render(0, 0)
    }

    const onStaticScroll = () => {
      if (motion) return
      const f = targetF()
      const idx = Math.min(SECTIONS.length - 1, Math.floor(f + 0.5))
      navLinks.forEach((link) => {
        if (link.dataset.nav === SECTIONS[idx].id) link.setAttribute('aria-current', 'true')
        else link.removeAttribute('aria-current')
      })
      setHeroActive(idx === 0)
    }

    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onStaticScroll, { passive: true })
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onStaticScroll)
      document.removeEventListener('visibilitychange', onVisibility)
      ro.disconnect()
    }
  }, [motion])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in')
            observer.unobserve(entry.target)
          }
        })
      },
      { rootMargin: '0px 0px -18% 0px', threshold: 0.05 },
    )
    document.querySelectorAll('[data-reveal]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const turnBack = () => {
    const hero = document.getElementById('top')
    if (!hero || hero.classList.contains('hero-vanish')) return
    rewind.current.target -= 360
    if (!motion) return
    hero.classList.add('hero-vanish')
    window.setTimeout(() => hero.classList.remove('hero-vanish'), 3200)
  }

  return (
    <div className="scene" aria-hidden={!heroActive}>
      <div
        ref={far}
        className="scene-far"
        style={{ backgroundImage: `url(${farImage})` }}
      />
      <div
        ref={fogA}
        className="scene-fog"
        style={{ top: '35%', background: 'radial-gradient(closest-side, rgb(78 88 52 / 0.55), transparent)' }}
      />
      <div
        ref={fogB}
        className="scene-fog"
        style={{ top: '-10%', background: 'radial-gradient(closest-side, rgb(98 227 211 / 0.07), transparent)' }}
      />
      <div className="scene-vignette" />

      <div ref={wrap} className="dial-wrap">
        <div ref={tilt} className="dial-tilt">
          <DialFace refs={{ arc, ringOuter, ringInner, sweep, hand, core }} />
        </div>
        <button
          type="button"
          className="dial-core-btn"
          onClick={turnBack}
          disabled={!heroActive}
          tabIndex={heroActive ? 0 : -1}
          aria-label="Повернуть время назад"
          title="Повернуть время назад"
        />
      </div>
    </div>
  )
}
