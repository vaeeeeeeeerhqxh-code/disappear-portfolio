export type LabMode = 'run' | 'pause' | 'rewind'

export type LabHud = {
  charge: number
  recorded: number
  back: number
  mode: LabMode
  frozen: boolean
}

type Callbacks = {
  onMode: (mode: LabMode) => void
  onHud: (hud: LabHud) => void
  onPulse?: (strength: number) => void
}

type Ring = {
  radius: number
  width: number
  segments: number
  tilt: number
  yaw: number
  speed: number
  fill: number
  ticks: boolean
  ct: number
  st: number
  cy: number
  sy: number
}

type Fragment = {
  ring: number
  angle: number
  scatterA: number
  scatterR: number
  scatterY: number
  phase: number
  wear: number
  tone: number
}

const HZ = 60
const STEP = 1 / HZ
const SECONDS = 7
const CAP = HZ * SECONDS
const MIN_REWIND = HZ / 2
const TRAIL = 6
const TRAIL_GAP = 2

const T = 0
const CHARGE = 1
const SPIN = 2
const YAW = 3
const PITCH = 4
const FLASH = 5
const RING = 6
const PX = 9
const PY = 10
const PZ = 11
const PON = 12
const PULSE = 13
const SLOTS = 4
const SLOT_SIZE = 5
const HEADER = PULSE + SLOTS * SLOT_SIZE + 1
const PULSE_LIFE = 2.6

const TEAL = '98,227,211'
const BONE = '232,225,204'

const ringDefs = [
  { radius: 0.3, width: 0.05, segments: 5, tilt: 0.46, yaw: 0.3, speed: 0.26, fill: 0.74, ticks: false },
  { radius: 0.52, width: 0.085, segments: 7, tilt: -0.22, yaw: -0.5, speed: -0.13, fill: 0.8, ticks: false },
  { radius: 0.8, width: 0.034, segments: 12, tilt: 0.1, yaw: 0.9, speed: 0.075, fill: 0.72, ticks: true },
]

const RINGS: Ring[] = ringDefs.map((r) => ({
  ...r,
  ct: Math.cos(r.tilt),
  st: Math.sin(r.tilt),
  cy: Math.cos(r.yaw),
  sy: Math.sin(r.yaw),
}))

const hash = (n: number) => {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453
  return v - Math.floor(v)
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

type P = { x: number; y: number; z: number; k: number }

export class TimeEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private cb: Callbacks
  private w = 0
  private h = 0
  private dpr = 1
  private scale = 1
  private cx = 0
  private cyS = 0
  private D = 3.4
  private cyw = 1
  private syw = 0
  private cp = 1
  private sp = 0

  private count: number
  private frags: Fragment[] = []
  private FS: number
  private PB: number
  private s: Float32Array
  private buf: Float32Array
  private head = -1
  private len = 0
  private cursor = 0
  private rewSpeed = 0

  private mode: LabMode = 'run'
  private timeScale = 0
  private motion = true
  private visible = false
  private pageVisible = true
  private raf = 0
  private last = 0
  private acc = 0
  private input = { x: 0, y: 0, z: 0, on: false }
  private tmp: P = { x: 0, y: 0, z: 0, k: 0 }
  private tmp2: P = { x: 0, y: 0, z: 0, k: 0 }
  private pts = new Float32Array(64)
  private lastHud = 0
  private autoPulseLock = false

  constructor(canvas: HTMLCanvasElement, width: number, cb: Callbacks) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2d context unavailable')
    this.ctx = ctx
    this.cb = cb
    this.count = width < 640 ? 230 : 480

    RINGS.forEach((ring, r) => {
      for (let j = 0; j < ring.segments; j++) {
        const n = r * 31 + j
        this.frags.push({
          ring: r,
          angle: (j / ring.segments) * Math.PI * 2,
          scatterA: (hash(n + 0.1) - 0.5) * 0.34,
          scatterR: 0.05 + hash(n + 0.2) * 0.16,
          scatterY: (hash(n + 0.3) - 0.5) * 0.3,
          phase: hash(n + 0.4) * Math.PI * 2,
          wear: hash(n + 0.5),
          tone: 0.8 + hash(n + 0.6) * 0.35,
        })
      }
    })

    this.PB = HEADER + this.frags.length * 6
    this.FS = this.PB + this.count * 6
    this.s = new Float32Array(this.FS)
    this.buf = new Float32Array(CAP * this.FS)
    this.seed()
  }

  private seed() {
    const s = this.s
    s.fill(0)
    s[CHARGE] = 0.3
    s[PITCH] = 0.4
    for (let i = 0; i < this.frags.length; i++) {
      const f = this.frags[i]
      const b = HEADER + i * 6
      s[b] = f.scatterA * 1.6
      s[b + 2] = f.scatterR * 1.8
      s[b + 4] = f.scatterY * 1.6
    }
    for (let i = 0; i < this.count; i++) this.spawn(i, 0.15 + Math.pow(hash(i * 1.7), 0.7) * 1.25)
    this.head = -1
    this.len = 0
    this.cursor = 0
  }

  private lane(i: number) {
    return (hash(i * 3.3) - 0.5) * 0.9
  }

  private spawn(i: number, radius?: number) {
    const s = this.s
    const b = this.PB + i * 6
    const r = radius ?? 1.15 + Math.random() * 0.45
    const a = Math.random() * Math.PI * 2
    const lane = this.lane(i)
    s[b] = Math.cos(a) * r
    s[b + 2] = Math.sin(a) * r
    s[b + 1] = lane * r * 0.9 + (Math.random() - 0.5) * 0.08
    const sw = 0.2
    s[b + 3] = -Math.sin(a) * sw
    s[b + 4] = 0
    s[b + 5] = Math.cos(a) * sw
  }

  // ——— public API ———

  resize(w: number, h: number) {
    this.w = Math.max(1, Math.round(w))
    this.h = Math.max(1, Math.round(h))
    this.dpr = Math.min(window.devicePixelRatio || 1, this.w < 640 ? 1.5 : 1.75)
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    this.canvas.style.width = `${this.w}px`
    this.canvas.style.height = `${this.h}px`
    this.scale = Math.min(this.w * 0.5, this.h * 0.47)
    this.cx = this.w / 2
    this.cyS = this.h * 0.5
    this.render()
  }

  setMotion(on: boolean) {
    this.motion = on
    if (!on && this.mode === 'rewind') this.endRewind('pause')
    this.kick()
    if (!on) this.render()
  }

  setVisible(visible: boolean) {
    this.visible = visible
    this.kick()
  }

  setPageVisible(visible: boolean) {
    this.pageVisible = visible
    this.kick()
  }

  setPointer(point: { x: number; y: number } | null) {
    if (!point) {
      this.input.on = false
      return
    }
    this.unproject(point.x, point.y, this.input)
    this.input.on = true
  }

  pointerScreen() {
    const s = this.view()
    if (s[PON] < 0.05 && !this.input.on) return null
    this.setCamera(s)
    this.project(this.input.x, this.input.y, this.input.z, this.tmp)
    return { x: this.tmp.x, y: this.tmp.y }
  }

  size() {
    return { w: this.w, h: this.h }
  }

  pulseAt(point: { x: number; y: number } | null, strength = 1) {
    if (this.mode !== 'run' || !this.motion) return
    const o = { x: 0, y: 0, z: 0 }
    if (point) this.unproject(point.x, point.y, o)
    this.firePulse(o.x, o.y, o.z, strength)
    this.kick()
  }

  pause() {
    if (this.mode === 'rewind') {
      this.endRewind('pause')
      this.timeScale = 0
      this.render()
      return
    }
    this.setMode('pause')
    this.kick()
  }

  resume() {
    if (this.mode === 'rewind') this.endRewind('run')
    else this.setMode('run')
    this.kick()
  }

  startRewind() {
    if (!this.motion || this.len < MIN_REWIND) return
    this.cursor = 0
    this.rewSpeed = 0.15
    this.setMode('rewind')
    this.kick()
  }

  stopRewind() {
    if (this.mode === 'rewind') this.endRewind('run')
    this.kick()
  }

  getMode() {
    return this.mode
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  // ——— loop ———

  private setMode(mode: LabMode) {
    if (mode === this.mode) return
    this.mode = mode
    this.cb.onMode(mode)
  }

  private shouldLoop() {
    if (!this.visible || !this.pageVisible || !this.motion) return false
    if (this.mode === 'pause' && this.timeScale === 0) return false
    return true
  }

  private kick() {
    if (this.raf || !this.shouldLoop()) {
      if (!this.shouldLoop()) this.emitHud(true)
      return
    }
    this.last = performance.now()
    this.acc = 0
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    this.raf = 0
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now

    if (this.mode === 'run') {
      this.timeScale = Math.min(1, this.timeScale + dt * (0.35 + this.timeScale * 1.6))
    } else if (this.mode === 'pause') {
      this.timeScale *= Math.exp(-dt * 9)
      if (this.timeScale < 0.004) this.timeScale = 0
    }

    this.acc += dt
    let steps = 0
    while (this.acc >= STEP && steps < 4) {
      this.acc -= STEP
      steps++
      if (this.mode === 'rewind') {
        if (!this.rewindTick()) break
      } else if (this.timeScale > 0) {
        this.simStep(STEP * this.timeScale)
        this.record()
      }
    }
    if (steps === 4) this.acc = 0

    this.render()
    const next = this.shouldLoop()
    this.emitHud(!next)
    if (next) this.raf = requestAnimationFrame(this.frame)
  }

  private emitHud(force: boolean) {
    const now = performance.now()
    if (!force && now - this.lastHud < 80) return
    this.lastHud = now
    const v = this.view()
    this.cb.onHud({
      charge: v[CHARGE],
      recorded: this.len / HZ,
      back: Math.floor(this.cursor) / HZ,
      mode: this.mode,
      frozen: this.mode === 'pause' && this.timeScale === 0,
    })
  }

  private record() {
    this.head = (this.head + 1) % CAP
    this.buf.set(this.s, this.head * this.FS)
    this.len = Math.min(CAP, this.len + 1)
  }

  private frameAt(back: number): Float32Array | null {
    if (back < 0 || back >= this.len) return null
    const idx = (this.head - back + CAP * 2) % CAP
    return this.buf.subarray(idx * this.FS, idx * this.FS + this.FS)
  }

  private view(): Float32Array {
    if (this.mode === 'rewind') return this.frameAt(Math.floor(this.cursor)) ?? this.s
    return this.s
  }

  private rewindTick() {
    this.rewSpeed = mix(this.rewSpeed, 1.3, 0.05)
    this.cursor += this.rewSpeed
    if (this.cursor >= this.len - 1) {
      this.cursor = this.len - 1
      this.endRewind('run')
      return false
    }
    return true
  }

  private endRewind(next: LabMode) {
    const back = Math.floor(this.cursor)
    const f = this.frameAt(back)
    if (f) this.s.set(f)
    if (back > 0) {
      this.head = (this.head - back + CAP * 2) % CAP
      this.len -= back
    }
    this.cursor = 0
    this.timeScale = 0
    this.setMode(next)
  }

  // ——— simulation ———

  private firePulse(x: number, y: number, z: number, strength: number) {
    const s = this.s
    let slot = 0
    let oldest = -1
    for (let k = 0; k < SLOTS; k++) {
      const b = PULSE + k * SLOT_SIZE
      if (s[b + 1] <= 0) {
        slot = k
        oldest = -1
        break
      }
      if (s[b] > oldest) {
        oldest = s[b]
        slot = k
      }
    }
    const b = PULSE + slot * SLOT_SIZE
    s[b] = 0
    s[b + 1] = strength
    s[b + 2] = x
    s[b + 3] = y
    s[b + 4] = z

    s[FLASH] = Math.min(1.4, s[FLASH] + strength)
    s[CHARGE] *= 1 - strength * 0.88

    for (let i = 0; i < this.count; i++) {
      const p = this.PB + i * 6
      let dx = s[p] - x
      let dy = s[p + 1] - y
      let dz = s[p + 2] - z
      let d = Math.hypot(dx, dy, dz) || 1
      let mag = strength * 2.1 * Math.exp(-d * 1.3)
      s[p + 3] += (dx / d) * mag
      s[p + 4] += (dy / d) * mag
      s[p + 5] += (dz / d) * mag
      dx = s[p]
      dy = s[p + 1]
      dz = s[p + 2]
      d = Math.hypot(dx, dy, dz) || 1
      mag = strength * 0.7 * Math.exp(-d * 0.8)
      s[p + 3] += (dx / d) * mag
      s[p + 4] += (dy / d) * mag
      s[p + 5] += (dz / d) * mag
    }

    for (let i = 0; i < this.frags.length; i++) {
      const b2 = HEADER + i * 6
      const near = this.fragDistance(i, x, y, z)
      const local = 1 + Math.exp(-near * 2.2) * 1.2
      s[b2 + 1] += (Math.random() - 0.5) * strength * 0.9 * local
      s[b2 + 3] += strength * (0.7 + Math.random() * 0.7) * local
      s[b2 + 5] += (Math.random() - 0.5) * strength * 1.6 * local
    }

    this.cb.onPulse?.(strength)
  }

  private fragCenter(i: number, s: Float32Array, out: { x: number; y: number; z: number }) {
    const f = this.frags[i]
    const ring = RINGS[f.ring]
    const b = HEADER + i * 6
    const a = f.angle + s[RING + f.ring] + s[b]
    const rad = ring.radius + s[b + 2] + ring.width / 2
    this.ringApply(ring, Math.cos(a) * rad, s[b + 4], Math.sin(a) * rad, out)
    return out
  }

  private fragDistance(i: number, x: number, y: number, z: number) {
    const c = this.fragCenter(i, this.s, this.tmp2)
    return Math.hypot(c.x - x, c.y - y, c.z - z)
  }

  private simStep(dt: number) {
    const s = this.s
    s[T] += dt
    const t = s[T]
    const inp = this.input

    const pk = 1 - Math.exp(-dt * 7)
    s[PON] += ((inp.on ? 1 : 0) - s[PON]) * (1 - Math.exp(-dt * 3.5))
    if (inp.on) {
      s[PX] += (inp.x - s[PX]) * pk
      s[PY] += (inp.y - s[PY]) * pk
      s[PZ] += (inp.z - s[PZ]) * pk
    }
    const pon = s[PON]

    const yawT = mix(Math.sin(t * 0.09) * 0.24, clamp(s[PX] * 0.38, -0.45, 0.45), pon)
    const pitchT = 0.4 + mix(Math.sin(t * 0.13) * 0.05, clamp(s[PY] * 0.16, -0.16, 0.16), pon)
    const ck = 1 - Math.exp(-dt * 1.4)
    s[YAW] += (yawT - s[YAW]) * ck
    s[PITCH] += (pitchT - s[PITCH]) * ck

    s[CHARGE] = Math.min(1, s[CHARGE] + dt * 0.03)
    s[FLASH] *= Math.exp(-dt * 2.4)
    const charge = s[CHARGE]
    const energy = 0.55 + charge * 1.2 + s[FLASH] * 3
    s[SPIN] += dt * (0.3 + charge * 1.1 + s[FLASH] * 5)
    for (let r = 0; r < RINGS.length; r++) s[RING + r] += dt * RINGS[r].speed * energy

    for (let k = 0; k < SLOTS; k++) {
      const b = PULSE + k * SLOT_SIZE
      if (s[b + 1] <= 0) continue
      s[b] += dt
      if (s[b] > PULSE_LIFE) s[b + 1] = 0
    }

    const asm = 1 - 0.86 * charge
    const c = this.tmp2
    for (let i = 0; i < this.frags.length; i++) {
      const f = this.frags[i]
      const b = HEADER + i * 6
      const tA = f.scatterA * asm + Math.sin(t * 0.4 + f.phase) * 0.012
      const tR = f.scatterR * asm + Math.sin(t * 0.6 + f.phase) * 0.014
      const tY = f.scatterY * asm + Math.cos(t * 0.5 + f.phase) * 0.016
      let aR = 0
      let aY = 0
      if (pon > 0.02) {
        this.fragCenter(i, s, c)
        const d = Math.hypot(c.x - s[PX], c.y - s[PY], c.z - s[PZ])
        if (d < 0.55) {
          const push = (0.55 - d) * 3.2 * pon
          aR += push
          aY += push * (c.y >= s[PY] ? 1 : -1) * 0.8
        }
      }
      const K = 5.5
      const C = 2.4
      s[b + 1] += ((tA - s[b]) * K - s[b + 1] * C) * dt
      s[b] += s[b + 1] * dt
      s[b + 3] += ((tR - s[b + 2]) * K - s[b + 3] * C + aR) * dt
      s[b + 2] += s[b + 3] * dt
      s[b + 5] += ((tY - s[b + 4]) * K - s[b + 5] * C + aY) * dt
      s[b + 4] += s[b + 5] * dt
    }

    const relax = 1 - Math.exp(-dt * 2.2)
    const px = s[PX]
    const py = s[PY]
    const pz = s[PZ]
    let absorbed = 0
    for (let i = 0; i < this.count; i++) {
      const b = this.PB + i * 6
      const x = s[b]
      const y = s[b + 1]
      const z = s[b + 2]
      const rxz = Math.hypot(x, z) || 1e-4
      const r = Math.hypot(rxz, y) || 1e-4
      const inward = (0.05 + 0.11 / (r + 0.25)) * (0.8 + charge * 0.5)
      const swirl = 0.16 + 0.3 / (r + 0.3)
      const lane = this.lane(i)
      const dvx = (-x / r) * inward + (-z / rxz) * swirl
      const dvz = (-z / r) * inward + (x / rxz) * swirl
      const dvy = (lane * r - y) * 0.9 - (y / r) * inward * 0.3

      let vx = s[b + 3] + (dvx - s[b + 3]) * relax
      let vy = s[b + 4] + (dvy - s[b + 4]) * relax
      let vz = s[b + 5] + (dvz - s[b + 5]) * relax

      if (pon > 0.02) {
        const ax = px - x
        const ay = py - y
        const az = pz - z
        const d2 = ax * ax + ay * ay + az * az
        const f = (pon * dt * 1.5) / (d2 + 0.05)
        vx += ax * f + az * f * 0.9
        vy += ay * f
        vz += az * f - ax * f * 0.9
      }

      const sp = Math.hypot(vx, vy, vz)
      if (sp > 3) {
        vx *= 3 / sp
        vy *= 3 / sp
        vz *= 3 / sp
      }
      s[b + 3] = vx
      s[b + 4] = vy
      s[b + 5] = vz
      s[b] = x + vx * dt
      s[b + 1] = y + vy * dt
      s[b + 2] = z + vz * dt

      if (r < 0.075) {
        absorbed++
        this.spawn(i)
      } else if (r > 2.4) {
        this.spawn(i)
      }
    }
    s[CHARGE] = Math.min(1, s[CHARGE] + absorbed * 0.0006)

    if (s[CHARGE] >= 0.999 && !this.autoPulseLock) {
      this.autoPulseLock = true
      this.firePulse(0, 0, 0, 0.78)
    } else if (s[CHARGE] < 0.9) {
      this.autoPulseLock = false
    }
  }

  // ——— projection ———

  private setCamera(s: Float32Array) {
    this.cyw = Math.cos(s[YAW])
    this.syw = Math.sin(s[YAW])
    this.cp = Math.cos(s[PITCH])
    this.sp = Math.sin(s[PITCH])
  }

  private project(x: number, y: number, z: number, out: P) {
    const x1 = x * this.cyw + z * this.syw
    const z1 = -x * this.syw + z * this.cyw
    const y2 = y * this.cp + z1 * this.sp
    const z2 = -y * this.sp + z1 * this.cp
    const zc = Math.max(0.4, z2 + this.D)
    const k = (this.scale * this.D) / zc
    out.x = this.cx + x1 * k
    out.y = this.cyS - y2 * k
    out.z = zc
    out.k = k / this.scale
    return out
  }

  private rotateDir(x: number, y: number, z: number, out: { x: number; y: number; z: number }) {
    const x1 = x * this.cyw + z * this.syw
    const z1 = -x * this.syw + z * this.cyw
    out.x = x1
    out.y = y * this.cp + z1 * this.sp
    out.z = -y * this.sp + z1 * this.cp
    return out
  }

  private unproject(sx: number, sy: number, out: { x: number; y: number; z: number }) {
    this.setCamera(this.view())
    const x1 = (sx - this.cx) / this.scale
    const y2 = -(sy - this.cyS) / this.scale
    const y = y2 * this.cp
    const z1 = y2 * this.sp
    out.x = x1 * this.cyw - z1 * this.syw
    out.y = y
    out.z = x1 * this.syw + z1 * this.cyw
  }

  private ringApply(ring: Ring, lx: number, ly: number, lz: number, out: { x: number; y: number; z: number }) {
    const y1 = ly * ring.ct - lz * ring.st
    const z1 = ly * ring.st + lz * ring.ct
    out.x = lx * ring.cy + z1 * ring.sy
    out.y = y1
    out.z = -lx * ring.sy + z1 * ring.cy
    return out
  }

  // ——— rendering ———

  private render() {
    if (!this.w) return
    const ctx = this.ctx
    const s = this.view()
    const t = s[T]
    const charge = s[CHARGE]
    const flash = s[FLASH]
    const rewinding = this.mode === 'rewind'
    const frozen = (this.mode === 'pause' && this.timeScale === 0) || !this.motion
    this.setCamera(s)

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, this.w, this.h)

    this.drawAtmosphere(t)

    const core = this.project(0, Math.sin(t * 0.8) * 0.02, 0, this.tmp)
    const coreX = core.x
    const coreY = core.y
    ctx.globalCompositeOperation = 'lighter'
    const glowR = this.scale * (0.6 + charge * 0.3 + flash * 0.6)
    const glow = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, glowR)
    glow.addColorStop(0, `rgba(${TEAL},${0.1 + charge * 0.14 + flash * 0.3})`)
    glow.addColorStop(0.4, `rgba(${TEAL},${0.03 + charge * 0.04 + flash * 0.08})`)
    glow.addColorStop(1, `rgba(${TEAL},0)`)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, this.w, this.h)
    ctx.globalCompositeOperation = 'source-over'

    const order: { i: number; z: number }[] = []
    const c = { x: 0, y: 0, z: 0 }
    for (let i = 0; i < this.frags.length; i++) {
      this.fragCenter(i, s, c)
      this.project(c.x, c.y, c.z, this.tmp)
      order.push({ i, z: this.tmp.z })
    }
    order.sort((a, b) => b.z - a.z)

    let split = order.findIndex((o) => o.z < this.D)
    if (split < 0) split = order.length
    for (let n = 0; n < split; n++) this.drawFragment(order[n].i, s, rewinding)

    const trails: Float32Array[] = []
    const base = this.mode === 'rewind' ? Math.floor(this.cursor) : 0
    if (this.len > 0) {
      for (let k = 1; k <= TRAIL; k++) {
        const f = this.mode === 'rewind' ? this.frameAt(base - k * TRAIL_GAP) : this.frameAt(base + k * TRAIL_GAP)
        if (!f) break
        trails.push(f)
      }
    }

    this.drawParticles(s, trails, false, rewinding)
    this.drawCrystal(s, coreX, coreY)
    this.drawParticles(s, trails, true, rewinding)
    for (let n = split; n < order.length; n++) this.drawFragment(order[n].i, s, rewinding)
    this.drawArcs(s, order, coreX, coreY)
    this.drawPulses(s)
    this.drawDust(t)

    if (flash > 0.02) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = `rgba(${TEAL},${Math.min(0.14, flash * 0.1)})`
      ctx.fillRect(0, 0, this.w, this.h)
    }

    if (rewinding) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = `rgba(${TEAL},0.035)`
      ctx.fillRect(0, 0, this.w, this.h)
      const scan = ((performance.now() / 1400) % 1) * this.h
      const g = ctx.createLinearGradient(0, scan - 60, 0, scan + 4)
      g.addColorStop(0, `rgba(${TEAL},0)`)
      g.addColorStop(1, `rgba(${TEAL},0.07)`)
      ctx.fillStyle = g
      ctx.fillRect(0, scan - 60, this.w, 64)
    }

    if (frozen) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = 'rgba(14,16,11,0.22)'
      ctx.fillRect(0, 0, this.w, this.h)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawAtmosphere(t: number) {
    const ctx = this.ctx
    const { w, h } = this

    ctx.save()
    ctx.translate(w * (0.5 + Math.sin(t * 0.05) * 0.06), h * 0.92)
    ctx.scale(1, 0.34)
    const fog = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.75)
    fog.addColorStop(0, 'rgba(78,88,52,0.42)')
    fog.addColorStop(1, 'rgba(78,88,52,0)')
    ctx.fillStyle = fog
    ctx.fillRect(-w, -h * 3, w * 2, h * 6)
    ctx.restore()

    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(t * 0.12 + i * 2.1) * w * 0.025
      const x0 = w * (0.62 + i * 0.11) + sway
      const spread = w * (0.05 + i * 0.025)
      const drop = h * 0.55
      const a = 0.035 + 0.02 * Math.sin(t * 0.3 + i * 1.7)
      const g = ctx.createLinearGradient(x0, 0, x0 - drop, h)
      g.addColorStop(0, `rgba(${BONE},${a})`)
      g.addColorStop(0.7, `rgba(${BONE},${a * 0.25})`)
      g.addColorStop(1, `rgba(${BONE},0)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x0 - spread * 0.4, 0)
      ctx.lineTo(x0 + spread * 0.4, 0)
      ctx.lineTo(x0 - drop + spread * 1.6, h)
      ctx.lineTo(x0 - drop - spread * 1.6, h)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawDust(t: number) {
    const ctx = this.ctx
    const { w, h } = this
    const n = w < 640 ? 40 : 80
    ctx.globalCompositeOperation = 'lighter'
    for (let k = 0; k < n; k++) {
      const sp = 0.004 + hash(k * 1.3) * 0.01
      const x = (((hash(k * 3.1) + t * sp * 0.5 + Math.sin(t * 0.21 + k) * 0.012) % 1) + 1) % 1
      const y = (((hash(k * 7.7) + t * sp * 0.3) % 1) + 1) % 1
      const a = 0.08 + 0.32 * (0.5 + 0.5 * Math.sin(t * 0.8 + k * 1.9))
      const size = 0.6 + hash(k * 9.1) * 1.4
      ctx.fillStyle = `rgba(${BONE},${a.toFixed(3)})`
      ctx.fillRect(x * w, y * h, size, size)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawFragment(i: number, s: Float32Array, rewinding: boolean) {
    const ctx = this.ctx
    const f = this.frags[i]
    const ring = RINGS[f.ring]
    const b = HEADER + i * 6
    const a = f.angle + s[RING + f.ring] + s[b]
    const half = (Math.PI / ring.segments) * ring.fill
    const rIn = ring.radius + s[b + 2]
    const rOut = rIn + ring.width
    const hy = s[b + 4]
    const THICK = 0.022
    const NA = 7
    const p = this.tmp
    const w3 = { x: 0, y: 0, z: 0 }

    const n = this.rotateDir(...this.ringNormal(ring), w3)
    const facing = n.z < 0
    const L = { x: -0.35, y: 0.75, z: -0.55 }
    const lam = 0.32 + 0.68 * Math.abs((n.x * L.x + n.y * L.y + n.z * L.z) / 1.0)

    const layer = (yOff: number) => {
      let idx = 0
      for (let j = 0; j < NA; j++) {
        const aa = a - half + (2 * half * j) / (NA - 1)
        this.ringApply(ring, Math.cos(aa) * rOut, hy + yOff, Math.sin(aa) * rOut, w3)
        this.project(w3.x, w3.y, w3.z, p)
        this.pts[idx++] = p.x
        this.pts[idx++] = p.y
      }
      for (let j = NA - 1; j >= 0; j--) {
        const aa = a - half + (2 * half * j) / (NA - 1)
        this.ringApply(ring, Math.cos(aa) * rIn, hy + yOff, Math.sin(aa) * rIn, w3)
        this.project(w3.x, w3.y, w3.z, p)
        this.pts[idx++] = p.x
        this.pts[idx++] = p.y
      }
      ctx.beginPath()
      ctx.moveTo(this.pts[0], this.pts[1])
      for (let k = 2; k < idx; k += 2) ctx.lineTo(this.pts[k], this.pts[k + 1])
      ctx.closePath()
    }

    const tone = f.tone * lam
    const br = mix(150, 84, f.wear * 0.7) * tone
    const bg = mix(118, 110, f.wear * 0.7) * tone
    const bb = mix(70, 90, f.wear * 0.7) * tone

    layer(facing ? -THICK : THICK)
    ctx.fillStyle = `rgb(${(br * 0.38) | 0},${(bg * 0.38) | 0},${(bb * 0.36) | 0})`
    ctx.fill()

    layer(0)
    ctx.fillStyle = `rgb(${br | 0},${bg | 0},${bb | 0})`
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = `rgba(${BONE},${0.1 + lam * 0.12})`
    ctx.stroke()

    const charge = s[CHARGE]
    ctx.globalCompositeOperation = 'lighter'
    ctx.beginPath()
    for (let j = 0; j < NA; j++) {
      const aa = a - half + (2 * half * j) / (NA - 1)
      this.ringApply(ring, Math.cos(aa) * rIn, hy, Math.sin(aa) * rIn, w3)
      this.project(w3.x, w3.y, w3.z, p)
      if (j === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    }
    ctx.strokeStyle = `rgba(${TEAL},${(rewinding ? 0.35 : 0.1) + charge * 0.5 + s[FLASH] * 0.4})`
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'

    ctx.beginPath()
    if (ring.ticks) {
      for (let j = 0; j < 5; j++) {
        const aa = a - half * 0.8 + (1.6 * half * j) / 4
        this.ringApply(ring, Math.cos(aa) * (rIn + ring.width * 0.15), hy, Math.sin(aa) * (rIn + ring.width * 0.15), w3)
        this.project(w3.x, w3.y, w3.z, p)
        ctx.moveTo(p.x, p.y)
        this.ringApply(ring, Math.cos(aa) * (rOut - ring.width * 0.15), hy, Math.sin(aa) * (rOut - ring.width * 0.15), w3)
        this.project(w3.x, w3.y, w3.z, p)
        ctx.lineTo(p.x, p.y)
      }
      ctx.strokeStyle = 'rgba(28,24,16,0.55)'
    } else {
      const mid = rIn + ring.width * 0.5
      for (let j = 0; j < NA; j++) {
        const aa = a - half * 0.86 + (1.72 * half * j) / (NA - 1)
        this.ringApply(ring, Math.cos(aa) * mid, hy, Math.sin(aa) * mid, w3)
        this.project(w3.x, w3.y, w3.z, p)
        if (j === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      }
      ctx.strokeStyle = 'rgba(28,24,16,0.5)'
    }
    ctx.lineWidth = 1
    ctx.stroke()
  }

  private ringNormal(ring: Ring): [number, number, number] {
    const o = { x: 0, y: 0, z: 0 }
    this.ringApply(ring, 0, 1, 0, o)
    return [o.x, o.y, o.z]
  }

  private drawParticles(s: Float32Array, trails: Float32Array[], front: boolean, rewinding: boolean) {
    const ctx = this.ctx
    const dim = new Path2D()
    const bright = new Path2D()
    const heads = new Path2D()
    const p = this.tmp
    const q = this.tmp2
    for (let i = 0; i < this.count; i++) {
      const b = this.PB + i * 6
      const x = s[b]
      const y = s[b + 1]
      const z = s[b + 2]
      this.project(x, y, z, p)
      if (p.z < this.D !== front) continue
      const r = Math.hypot(x, y, z)
      const path = r < 0.45 ? bright : dim
      path.moveTo(p.x, p.y)
      let lx = x
      let ly = y
      let lz = z
      for (let k = 0; k < trails.length; k++) {
        const tf = trails[k]
        const qx = tf[b]
        const qy = tf[b + 1]
        const qz = tf[b + 2]
        const dx = qx - lx
        const dy = qy - ly
        const dz = qz - lz
        if (dx * dx + dy * dy + dz * dz > 0.06) break
        this.project(qx, qy, qz, q)
        path.lineTo(q.x, q.y)
        lx = qx
        ly = qy
        lz = qz
      }
      const hs = clamp(1.1 + p.k * 1.1, 1, 3)
      heads.rect(p.x - hs / 2, p.y - hs / 2, hs, hs)
    }
    const depth = front ? 1 : 0.6
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'
    ctx.lineWidth = 1
    ctx.strokeStyle = rewinding ? `rgba(180,245,236,${0.26 * depth})` : `rgba(${TEAL},${0.22 * depth})`
    ctx.stroke(dim)
    ctx.lineWidth = 1.3
    ctx.strokeStyle = `rgba(${TEAL},${0.5 * depth})`
    ctx.stroke(bright)
    ctx.fillStyle = rewinding ? `rgba(220,255,250,${0.8 * depth})` : `rgba(200,250,242,${0.72 * depth})`
    ctx.fill(heads)
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawCrystal(s: Float32Array, coreX: number, coreY: number) {
    const ctx = this.ctx
    const t = s[T]
    const charge = s[CHARGE]
    const flash = s[FLASH]
    const spin = s[SPIN]
    const pon = s[PON]
    const leanZ = -clamp(s[PX], -1, 1) * 0.28 * pon
    const leanX = clamp(s[PZ] - s[PY], -1, 1) * 0.2 * pon
    const bob = Math.sin(t * 0.8) * 0.02
    const Hc = 0.3 + charge * 0.02
    const Hb = 0.22
    const Rc = 0.085 + flash * 0.01

    const verts: [number, number, number][] = [[0, Hc, 0], [0, -Hb, 0]]
    for (let k = 0; k < 6; k++) {
      const a = spin + (k * Math.PI) / 3
      verts.push([Math.cos(a) * Rc, 0.02, Math.sin(a) * Rc])
    }
    const cz = Math.cos(leanZ)
    const sz = Math.sin(leanZ)
    const cx = Math.cos(leanX)
    const sx = Math.sin(leanX)
    const proj = verts.map(([x, y, z]) => {
      const x1 = x * cz - y * sz
      const y1 = x * sz + y * cz
      const y2 = y1 * cx - z * sx
      const z2 = y1 * sx + z * cx
      const camDir = this.rotateDir(x1, y2 + bob, z2, { x: 0, y: 0, z: 0 })
      const pp = this.project(x1, y2 + bob, z2, { x: 0, y: 0, z: 0, k: 0 })
      return { sx: pp.x, sy: pp.y, cxs: camDir.x, cys: camDir.y, czs: camDir.z }
    })

    const faces: { a: number; b: number; c: number; z: number; nz: number; lit: number }[] = []
    const L = [-0.45, 0.6, -0.65]
    for (let k = 0; k < 6; k++) {
      const r1 = 2 + k
      const r2 = 2 + ((k + 1) % 6)
      for (const tri of [
        [0, r1, r2],
        [1, r2, r1],
      ]) {
        const [A, B, C] = tri.map((ix) => proj[ix])
        const ux = B.cxs - A.cxs
        const uy = B.cys - A.cys
        const uz = B.czs - A.czs
        const vx = C.cxs - A.cxs
        const vy = C.cys - A.cys
        const vz = C.czs - A.czs
        let nx = uy * vz - uz * vy
        let ny = uz * vx - ux * vz
        let nz = ux * vy - uy * vx
        const nl = Math.hypot(nx, ny, nz) || 1
        nx /= nl
        ny /= nl
        nz /= nl
        const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2])
        faces.push({ a: tri[0], b: tri[1], c: tri[2], z: (A.czs + B.czs + C.czs) / 3, nz, lit })
      }
    }
    faces.sort((f1, f2) => f2.z - f1.z)

    for (const f of faces) {
      const A = proj[f.a]
      const B = proj[f.b]
      const C = proj[f.c]
      const back = f.nz > 0
      const e = clamp(f.lit * 0.75 + charge * 0.25 + flash * 0.4, 0, 1)
      const r = mix(16, 150, e)
      const g = mix(52, 238, e)
      const bl = mix(50, 226, e)
      ctx.beginPath()
      ctx.moveTo(A.sx, A.sy)
      ctx.lineTo(B.sx, B.sy)
      ctx.lineTo(C.sx, C.sy)
      ctx.closePath()
      ctx.fillStyle = `rgba(${r | 0},${g | 0},${bl | 0},${back ? 0.42 : 0.78})`
      ctx.fill()
      if (!back) {
        ctx.strokeStyle = `rgba(225,255,248,${0.18 + charge * 0.3})`
        ctx.lineWidth = 0.8
        ctx.stroke()
      }
    }

    ctx.globalCompositeOperation = 'lighter'
    const rr = this.scale * (0.1 + charge * 0.05 + flash * 0.14)
    const g = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, rr)
    g.addColorStop(0, `rgba(235,255,252,${0.55 + flash * 0.4})`)
    g.addColorStop(0.35, `rgba(${TEAL},${0.35 + charge * 0.25})`)
    g.addColorStop(1, `rgba(${TEAL},0)`)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(coreX, coreY, rr, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawArcs(s: Float32Array, order: { i: number; z: number }[], coreX: number, coreY: number) {
    const charge = s[CHARGE]
    const flash = s[FLASH]
    const power = Math.max((charge - 0.5) * 2, flash * 0.8)
    if (power <= 0.02) return
    const ctx = this.ctx
    const t = s[T]
    const tick = Math.floor(t * 9)
    const c = { x: 0, y: 0, z: 0 }
    const p = this.tmp
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineWidth = 1
    ctx.lineJoin = 'round'
    let drawn = 0
    for (let n = order.length - 1; n >= 0 && drawn < 4; n--) {
      const i = order[n].i
      if (this.frags[i].ring === 2) continue
      if (hash(tick * 1.37 + i * 7.1) > 0.18 + power * 0.35) continue
      drawn++
      this.fragCenter(i, s, c)
      this.project(c.x, c.y, c.z, p)
      const ex = p.x
      const ey = p.y
      const dx = ex - coreX
      const dy = ey - coreY
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len
      ctx.beginPath()
      ctx.moveTo(coreX, coreY)
      const segs = 7
      for (let k = 1; k < segs; k++) {
        const u = k / segs
        const off = (hash(tick * 3.1 + i * 1.9 + k * 4.7) - 0.5) * len * 0.18 * Math.sin(u * Math.PI)
        ctx.lineTo(coreX + dx * u + nx * off, coreY + dy * u + ny * off)
      }
      ctx.lineTo(ex, ey)
      ctx.strokeStyle = `rgba(${TEAL},${0.12 + power * 0.4})`
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.strokeStyle = `rgba(230,255,252,${0.2 + power * 0.5})`
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawPulses(s: Float32Array) {
    const ctx = this.ctx
    const p = this.tmp
    ctx.globalCompositeOperation = 'lighter'
    for (let k = 0; k < SLOTS; k++) {
      const b = PULSE + k * SLOT_SIZE
      const strength = s[b + 1]
      if (strength <= 0) continue
      const age = s[b]
      const life = 1 - age / PULSE_LIFE
      const alpha = strength * life * life
      const R = 0.05 + age * 1.5 * (1 - age / (PULSE_LIFE * 2.2))
      const ox = s[b + 2]
      const oy = s[b + 3]
      const oz = s[b + 4]
      for (const [tiltCos, tiltSin, wgt] of [
        [1, 0, 1],
        [0.5, 0.866, 0.45],
      ] as const) {
        ctx.beginPath()
        for (let j = 0; j <= 56; j++) {
          const a = (j / 56) * Math.PI * 2
          const lx = Math.cos(a) * R
          const lz = Math.sin(a) * R
          this.project(ox + lx, oy - lz * tiltSin, oz + lz * tiltCos, p)
          if (j === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        }
        ctx.strokeStyle = `rgba(${TEAL},${alpha * 0.16 * wgt})`
        ctx.lineWidth = 6
        ctx.stroke()
        ctx.strokeStyle = `rgba(215,255,248,${alpha * 0.55 * wgt})`
        ctx.lineWidth = 1.2
        ctx.stroke()
      }
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
