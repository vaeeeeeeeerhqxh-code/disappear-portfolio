import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceClockwork, CLOCKWORK_HISTORY_CAPACITY, CLOCKWORK_STEP, ClockworkHistory, createClockworkState, windClockwork } from '../lib/clockwork-engine.ts'

test('rewind restores the recorded mechanical, energy and flow state exactly', () => {
  let state = createClockworkState()
  const history = new ClockworkHistory()
  const initial = { ...state }
  for (let i = 0; i < 300; i++) {
    history.push(state)
    if (i === 100) windClockwork(state, 60)
    advanceClockwork(state)
  }
  for (let i = 0; i < 300; i++) state = history.pop()
  assert.deepEqual(state, initial)
  assert.equal(history.pop(), undefined)
})

test('history retains at most seven seconds after long running', () => {
  const state = createClockworkState()
  const history = new ClockworkHistory()
  let oldestRetained
  for (let i = 0; i < 3000; i++) {
    if (i === 3000 - CLOCKWORK_HISTORY_CAPACITY) oldestRetained = { ...state }
    history.push(state)
    advanceClockwork(state)
  }
  assert.equal(history.length, CLOCKWORK_HISTORY_CAPACITY)
  assert.equal(history.seconds, 7)
  let oldest
  while (history.length) oldest = history.pop()
  assert.deepEqual(oldest, oldestRetained)
})

test('new motion branches after rewind without resurrecting discarded future', () => {
  let state = createClockworkState()
  const history = new ClockworkHistory(10)
  for (let i = 0; i < 10; i++) { history.push(state); advanceClockwork(state) }
  for (let i = 0; i < 4; i++) state = history.pop()
  const branch = { ...state }
  windClockwork(state, 80)
  history.push(state)
  const wound = { ...state }
  advanceClockwork(state)
  assert.deepEqual(history.pop(), wound)
  const beforeBranch = history.pop()
  assert.ok(beforeBranch.time < branch.time)
  assert.ok(beforeBranch.energy < wound.energy)
  assert.equal(history.length, 5)
})

test('reset clears the history and energy stays bounded', () => {
  const state = createClockworkState()
  const history = new ClockworkHistory()
  for (let i = 0; i < 100; i++) windClockwork(state, i % 2 ? -80 : 80)
  assert.equal(state.energy, 1)
  for (let i = 0; i < 10000; i++) advanceClockwork(state, CLOCKWORK_STEP)
  assert.ok(state.energy >= .08 && state.energy <= 1)
  history.push(state); history.clear()
  assert.equal(history.length, 0)
  assert.equal(history.pop(), undefined)
  assert.equal(createClockworkState().energy, .42)
})
