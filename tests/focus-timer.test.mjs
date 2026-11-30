import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTimer, startTimer, pauseTimer, updateTimer, resetTimer, remainingTime,
  validateRestoredTimer, createFocusState, restoreFocusState, reduceFocusState,
  timerToken, activeTaskTitle, getFocusStats, localDay,
} from '../lib/focus-timer.ts';

const action = (state, value, now = 1000) => reduceFocusState(state, value, now).state;
const start = (state, sessionId = 'session-1', now = 1000) => action(state,
  { type: 'toggle', expectedTimer: timerToken(state), sessionId }, now);
const shortState = () => ({ ...createFocusState(), timer: createTimer({ durationMs: 60000 }) });
const task = (state, id, title) => action(state, { type: 'addTask', id, title });

test('deadline calculation remains accurate after delayed ticks and background suspension', () => {
  const timer = startTimer(createTimer({ durationMs: 10000 }), 1000);
  assert.equal(remainingTime(timer, 4500), 6500);
  assert.equal(remainingTime(timer, 10999), 1);
  const completed = updateTimer(timer, 100000);
  assert.equal(completed.remainingMs, 0);
  assert.equal(completed.completedAt, 11000);
  assert.strictEqual(updateTimer(completed, 200000), completed);
});

test('pause/resume preserves the exact remainder and immutable source objects', () => {
  const idle = Object.freeze(createTimer({ durationMs: 10000 }));
  const running = Object.freeze(startTimer(idle, 1000));
  const paused = Object.freeze(pauseTimer(running, 4250));
  assert.equal(paused.remainingMs, 6750);
  assert.equal(remainingTime(paused, 1000000), 6750);
  const resumed = startTimer(paused, 20000);
  assert.equal(resumed.endsAt, 26750);
  assert.equal(resumed.startedAt, 1000);
  assert.equal(idle.status, 'idle');
  assert.equal(running.status, 'running');
  assert.deepEqual(resetTimer(resumed), idle);
});

test('a pause at the deadline completes instead of creating a zero-length paused timer', () => {
  const running = startTimer(createTimer({ durationMs: 1 }), 1000);
  assert.equal(pauseTimer(running, 1001).status, 'completed');
  assert.equal(pauseTimer(running, 1001).completedAt, 1001);
});

test('restoration catches up expired timers and rejects malformed or extended deadlines', () => {
  const timer = startTimer(createTimer({ durationMs: 1000 }), 100);
  assert.equal(validateRestoredTimer(timer, 2000).status, 'completed');
  for (const value of [null, [], {}, { ...timer, status: 'nonsense' }, { ...timer, durationMs: Infinity },
    { ...timer, durationMs: 10800001 }, { ...timer, remainingMs: -1 }, { ...timer, mode: 'unknown' },
    { ...timer, startedAt: 600 }, { ...timer, endsAt: 1600 }, { ...timer, completedAt: 1 }]) {
    assert.equal(validateRestoredTimer(value, 500), null);
  }
  assert.throws(() => createTimer({ durationMs: 0 }), RangeError);
});

test('task title is a session snapshot even if selected task changes or is deleted', () => {
  let state = task(shortState(), 'task-a', 'Разобраться с Java');
  state = task(state, 'task-b', 'Прочитать главу');
  state = start(state);
  state = action(state, { type: 'selectTask', id: 'task-b' }, 2000);
  state = action(state, { type: 'removeTask', id: 'task-a' }, 3000);
  assert.equal(activeTaskTitle(state), 'Разобраться с Java');
  const finished = reduceFocusState(state, { type: 'settle' }, 100000);
  assert.equal(finished.state.history[0].task, 'Разобраться с Java');
  assert.equal(finished.state.selectedTask, 'task-b');
  assert.equal(finished.state.tasks.length, 1);
});

test('reload and second-tab settlement produce exactly one history entry and completion signal', () => {
  const running = start(task(shortState(), 'task-a', 'Работа'));
  const restored = restoreFocusState(JSON.stringify(running), 100000);
  const first = reduceFocusState(restored, { type: 'settle' }, 100000);
  assert.equal(first.state.history.length, 1);
  assert.equal(first.completed.id, 'session-1');
  assert.equal(first.state.history[0].endedAt, 61000);
  const second = reduceFocusState(restoreFocusState(JSON.stringify(first.state), 101000), { type: 'settle' }, 101000);
  assert.equal(second.state.history.length, 1);
  assert.equal(second.completed, null);
  assert.deepEqual(second.state, first.state);
});

test('a late tab cannot reset or pause a different current session', () => {
  const old = start(shortState(), 'old', 1000);
  let latest = action(old, { type: 'reset', expectedTimer: timerToken(old) }, 2000);
  latest = task(latest, 'new-task', 'Новая задача');
  latest = start(latest, 'new', 3000);
  for (const staleAction of [
    { type: 'reset', expectedTimer: timerToken(old), mode: 'short' },
    { type: 'toggle', expectedTimer: timerToken(old), sessionId: 'unused' },
  ]) {
    const result = reduceFocusState(latest, staleAction, 5000);
    assert.equal(result.accepted, false);
    assert.equal(result.state.session.id, 'new');
    assert.equal(result.state.timer.status, 'running');
    assert.equal(result.state.tasks[0].title, 'Новая задача');
  }
});

test('a late tab cannot undo a pause or a resumed deadline in the same session', () => {
  const old = start(shortState(), 'same', 1000);
  const paused = action(old, { type: 'toggle', expectedTimer: timerToken(old), sessionId: 'unused' }, 5000);
  const staleReset = { type: 'reset', expectedTimer: timerToken(old) };
  let result = reduceFocusState(paused, staleReset, 100000);
  assert.equal(result.accepted, false);
  assert.equal(result.state.timer.status, 'paused');
  assert.equal(result.state.history.length, 0);
  const resumed = start(paused, 'unused', 200000);
  result = reduceFocusState(resumed, staleReset, 201000);
  assert.equal(result.accepted, false);
  assert.equal(result.state.timer.endsAt, resumed.timer.endsAt);
});

test('completion settles current persisted data and keeps latest task/settings edits', () => {
  let latest = start(task(shortState(), 'old-task', 'Снимок задачи'));
  latest = task(latest, 'new-task', 'Новое дело');
  latest = action(latest, { type: 'selectTask', id: 'new-task' }, 2000);
  latest = action(latest, { type: 'settings', settings: { focus: 45, sound: true, goal: 8 } }, 3000);
  const result = reduceFocusState(latest, { type: 'settle' }, 100000);
  assert.equal(result.state.settings.focus, 45);
  assert.equal(result.state.settings.sound, true);
  assert.equal(result.state.settings.goal, 8);
  assert.equal(result.state.selectedTask, 'new-task');
  assert.equal(result.state.tasks.length, 2);
  assert.equal(result.state.history[0].task, 'Снимок задачи');
  assert.equal(result.state.history[0].durationMs, 60000);
});

test('duration edits during a run apply only to the next session', () => {
  const running = start(shortState());
  const changed = action(running, { type: 'settings', settings: { focus: 50 } }, 3000);
  assert.equal(changed.timer.endsAt, running.timer.endsAt);
  assert.equal(changed.timer.durationMs, 60000);
  const idle = action(changed, { type: 'reset', expectedTimer: timerToken(changed) }, 4000);
  assert.equal(idle.timer.durationMs, 50 * 60000);
  assert.equal(idle.timer.status, 'idle');
  assert.equal(idle.session, null);
});

test('breaks never add focus history and changing to the next mode never autostarts', () => {
  let state = start(shortState());
  state = action(state, { type: 'settle' }, 100000);
  state = action(state, { type: 'next', expectedTimer: timerToken(state) }, 100000);
  assert.equal(state.timer.mode, 'short');
  assert.equal(state.timer.status, 'idle');
  state = start(state, 'break-1', 110000);
  const finished = reduceFocusState(state, { type: 'settle' }, 1000000);
  assert.equal(finished.completed.mode, 'short');
  assert.equal(finished.state.history.length, 1);
  const next = action(finished.state, { type: 'next', expectedTimer: timerToken(finished.state) }, 1000000);
  assert.equal(next.timer.mode, 'focus');
  assert.equal(next.timer.status, 'idle');
});

test('a late Pause click records completion without starting a new session', () => {
  const running = start(shortState());
  const result = reduceFocusState(running,
    { type: 'toggle', expectedTimer: timerToken(running), sessionId: 'should-not-start' }, 100000);
  assert.equal(result.state.timer.status, 'completed');
  assert.equal(result.state.session.id, 'session-1');
  assert.equal(result.state.history.length, 1);
});

test('task edits applied to latest shared state preserve tasks added in another tab', () => {
  const first = task(createFocusState(), 'tab-a-task', 'Задача A');
  const second = task(restoreFocusState(JSON.stringify(first), 1000), 'tab-b-task', 'Задача B');
  assert.deepEqual(second.tasks.map(item => item.title), ['Задача A', 'Задача B']);
  const rejected = reduceFocusState(second, { type: 'addTask', id: 'bad', title: '   ' }, 1000);
  assert.equal(rejected.accepted, false);
  assert.equal(rejected.state.tasks.length, 2);
});

test('daily statistics use local calendar days, not a UTC date prefix', () => {
  const today = new Date(2026, 10, 30, 0, 30).getTime();
  const yesterday = new Date(2026, 10, 29, 23, 30).getTime();
  const state = { ...createFocusState(), history: [
    { id: 'today', task: 'Сегодня', durationMs: 25 * 60000, endedAt: today },
    { id: 'yesterday', task: 'Вчера', durationMs: 50 * 60000, endedAt: yesterday },
  ] };
  assert.notEqual(localDay(today), localDay(yesterday));
  assert.deepEqual(getFocusStats(state, today), { todayMinutes: 25, todaySessions: 1, goal: 4, latestSession: state.history[0] });
});

test('v1 restoration sanitizes settings, duplicates and invalid saved content', () => {
  const restored = restoreFocusState({ version: 1,
    settings: { focus: 900, short: -5, long: 60, goal: 0, sound: 'yes' },
    tasks: [{ id: 'a', title: '  Учиться  ', done: false }, { id: 'a', title: 'Дубликат' }, { id: 'b', title: '' }],
    selectedTask: 'a', history: [{ id: 'h', task: 'Работа', durationMs: 60000, endedAt: 100 },
      { id: 'h', task: 'Дубликат', durationMs: 60000, endedAt: 100 },
      { id: 'future', task: 'Будущее', durationMs: 60000, endedAt: 20000 }],
  }, 1000);
  assert.deepEqual(restored.settings, { focus: 25, short: 5, long: 60, goal: 4, sound: false });
  assert.deepEqual(restored.tasks, [{ id: 'a', title: 'Учиться', done: false }]);
  assert.equal(restored.history.length, 1);
  assert.equal(restored.version, 2);
  assert.equal(restoreFocusState('{bad json').timer.status, 'idle');
});
