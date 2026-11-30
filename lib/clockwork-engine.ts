export const CLOCKWORK_STEP = 1 / 60
export const CLOCKWORK_HISTORY_SECONDS = 7
export const CLOCKWORK_HISTORY_CAPACITY = Math.round(CLOCKWORK_HISTORY_SECONDS / CLOCKWORK_STEP)

export type ClockworkState = {
  time: number
  drive: number
  winding: number
  flow: number
  energy: number
  speed: number
}

export function createClockworkState(): ClockworkState {
  return { time: 0, drive: 8, winding: 0, flow: 0, energy: 0.42, speed: 24 }
}

export function advanceClockwork(state: ClockworkState, dt = CLOCKWORK_STEP) {
  state.time += dt
  state.energy = Math.max(0.08, state.energy - dt * 0.012)
  state.speed += (12 + state.energy * 64 - state.speed) * (1 - Math.exp(-dt * 2.8))
  state.drive += state.speed * dt
  state.winding += state.speed * dt * 0.12
  state.flow += dt * (0.07 + state.speed / 220)
}

export function windClockwork(state: ClockworkState, degrees: number) {
  const turn = Math.max(-90, Math.min(90, degrees))
  state.winding += turn
  state.drive += turn * 0.22
  state.energy = Math.min(1, state.energy + Math.abs(turn) / 250)
  state.speed = Math.min(100, state.speed + Math.abs(turn) * 0.15)
}

/** Fixed-capacity timeline. Popping consumes the future, so resumed motion creates a new branch. */
export class ClockworkHistory {
  private readonly entries: (ClockworkState | undefined)[]
  private writeIndex = 0
  private count = 0
  readonly capacity: number

  constructor(capacity = CLOCKWORK_HISTORY_CAPACITY) {
    this.capacity = capacity
    this.entries = new Array(capacity)
  }

  get length() { return this.count }
  get seconds() { return this.count * CLOCKWORK_STEP }

  push(state: ClockworkState) {
    this.entries[this.writeIndex] = { ...state }
    this.writeIndex = (this.writeIndex + 1) % this.capacity
    this.count = Math.min(this.capacity, this.count + 1)
  }

  pop(): ClockworkState | undefined {
    if (this.count === 0) return undefined
    this.writeIndex = (this.writeIndex - 1 + this.capacity) % this.capacity
    const snapshot = this.entries[this.writeIndex]
    this.entries[this.writeIndex] = undefined
    this.count--
    return snapshot ? { ...snapshot } : undefined
  }

  clear() {
    this.entries.fill(undefined)
    this.count = 0
    this.writeIndex = 0
  }
}
