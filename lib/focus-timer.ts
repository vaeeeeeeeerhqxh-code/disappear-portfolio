export type FocusMode = 'focus' | 'short' | 'long';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface FocusSettings {
  focus: number;
  short: number;
  long: number;
  goal: number;
  sound: boolean;
}

export interface FocusTimer {
  mode: FocusMode;
  durationMs: number;
  remainingMs: number;
  status: TimerStatus;
  startedAt: number | null;
  endsAt: number | null;
  completedAt: number | null;
}

export interface FocusTask { id: string; title: string; done: boolean }
export interface FocusSession { id: string; task: string; settledAt: number | null }
export interface FocusHistoryEntry { id: string; task: string; durationMs: number; endedAt: number }
export interface FocusState {
  version: 2;
  revision: number;
  settings: FocusSettings;
  timer: FocusTimer;
  tasks: FocusTask[];
  selectedTask: string | null;
  session: FocusSession | null;
  history: FocusHistoryEntry[];
}

export interface FocusStats {
  todayMinutes: number;
  todaySessions: number;
  goal: number;
  latestSession: FocusHistoryEntry | null;
}

export const FOCUS_STORAGE_KEY = 'disappear.focus.v1';
export const DEFAULT_FOCUS_SETTINGS: Readonly<FocusSettings> = Object.freeze({
  focus: 25, short: 5, long: 15, goal: 4, sound: false,
});
const MODES = new Set<FocusMode>(['focus', 'short', 'long']);
const STATUSES = new Set<TimerStatus>(['idle', 'running', 'paused', 'completed']);
const MAX_DURATION = 3 * 60 * 60 * 1000;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

function text(value: unknown, max = 100): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

function timestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
}

function integer(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export function isFocusMode(value: unknown): value is FocusMode {
  return typeof value === 'string' && MODES.has(value as FocusMode);
}

export function createTimer({ durationMs, mode = 'focus' }: { durationMs: number; mode?: FocusMode }): FocusTimer {
  if (!Number.isSafeInteger(durationMs) || durationMs < 1 || durationMs > MAX_DURATION) {
    throw new RangeError('Timer duration must be between 1 millisecond and 3 hours.');
  }
  if (!isFocusMode(mode)) throw new TypeError('Unknown timer mode.');
  return { mode, durationMs, remainingMs: durationMs, status: 'idle', startedAt: null, endsAt: null, completedAt: null };
}

export function remainingTime(timer: FocusTimer, now = Date.now()): number {
  if (timer.status === 'completed') return 0;
  const remaining = timer.status === 'running' ? (timer.endsAt ?? now) - now : timer.remainingMs;
  return Math.max(0, Math.min(timer.durationMs, Math.ceil(remaining)));
}

export function updateTimer(timer: FocusTimer, now = Date.now()): FocusTimer {
  if (timer.status !== 'running' || remainingTime(timer, now) > 0) return timer;
  return { ...timer, status: 'completed', remainingMs: 0, completedAt: timer.endsAt };
}

export function startTimer(timer: FocusTimer, now = Date.now()): FocusTimer {
  if (timer.status !== 'idle' && timer.status !== 'paused') return updateTimer(timer, now);
  const remainingMs = remainingTime(timer, now);
  return { ...timer, status: 'running', remainingMs, startedAt: timer.startedAt ?? now,
    endsAt: now + remainingMs, completedAt: null };
}

export function pauseTimer(timer: FocusTimer, now = Date.now()): FocusTimer {
  const current = updateTimer(timer, now);
  return current.status === 'running'
    ? { ...current, status: 'paused', remainingMs: remainingTime(current, now), endsAt: null }
    : current;
}

export function resetTimer(timer: FocusTimer): FocusTimer {
  return createTimer({ durationMs: timer.durationMs, mode: timer.mode });
}

export function validateRestoredTimer(value: unknown, now = Date.now()): FocusTimer | null {
  const source = record(value);
  if (!source || !timestamp(now)) return null;
  const { mode, durationMs, remainingMs, status, startedAt, endsAt, completedAt } = source;
  if (!isFocusMode(mode) || typeof status !== 'string' || !STATUSES.has(status as TimerStatus)) return null;
  if (typeof durationMs !== 'number' || !Number.isSafeInteger(durationMs) || durationMs < 1 || durationMs > MAX_DURATION) return null;
  if (typeof remainingMs !== 'number' || !Number.isSafeInteger(remainingMs) || remainingMs < 0 || remainingMs > durationMs) return null;
  if (status === 'idle') {
    if (remainingMs !== durationMs || startedAt !== null || endsAt !== null || completedAt !== null) return null;
  } else {
    if (!timestamp(startedAt) || startedAt > now) return null;
    if (status === 'paused') {
      if (remainingMs === 0 || endsAt !== null || completedAt !== null) return null;
    } else {
      if (!timestamp(endsAt) || endsAt < startedAt) return null;
      if (status === 'running') {
        if (remainingMs === 0 || completedAt !== null || endsAt - now > remainingMs) return null;
      } else if (remainingMs !== 0 || completedAt !== endsAt || endsAt > now) return null;
    }
  }
  return updateTimer({ mode, durationMs, remainingMs, status: status as TimerStatus,
    startedAt: startedAt as number | null, endsAt: endsAt as number | null,
    completedAt: completedAt as number | null }, now);
}

export function parseFocusSettings(value: unknown): FocusSettings {
  const source = record(value);
  return {
    focus: integer(source?.focus, 1, 120, 25),
    short: integer(source?.short, 1, 60, 5),
    long: integer(source?.long, 1, 60, 15),
    goal: integer(source?.goal, 1, 12, 4),
    sound: typeof source?.sound === 'boolean' ? source.sound : false,
  };
}

export function createFocusState(): FocusState {
  return { version: 2, revision: 0, settings: { ...DEFAULT_FOCUS_SETTINGS },
    timer: createTimer({ durationMs: DEFAULT_FOCUS_SETTINGS.focus * 60000 }),
    tasks: [], selectedTask: null, session: null, history: [] };
}

export function cleanHistory(value: unknown, now = Date.now()): FocusHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  const history: FocusHistoryEntry[] = [];
  for (const item of value) {
    const row = record(item);
    if (!row || !text(row.id) || !text(row.task) || ids.has(row.id)) continue;
    if (!timestamp(row.endedAt) || row.endedAt > now ||
        typeof row.durationMs !== 'number' || !Number.isSafeInteger(row.durationMs) || row.durationMs < 1 || row.durationMs > 7200000) continue;
    ids.add(row.id);
    history.push({ id: row.id, task: row.task.trim(), durationMs: row.durationMs, endedAt: row.endedAt });
  }
  return history.sort((a, b) => b.endedAt - a.endedAt || a.id.localeCompare(b.id)).slice(0, 500);
}

/** Accepts both the standalone Focus v1 snapshot and this typed v2 state. */
export function restoreFocusState(value: unknown, now = Date.now()): FocusState {
  let parsed = value;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { parsed = null; }
  }
  const source = record(parsed);
  if (!source) return createFocusState();
  const settings = parseFocusSettings(source.settings);
  const taskIds = new Set<string>();
  const tasks: FocusTask[] = [];
  for (const value of Array.isArray(source.tasks) ? source.tasks : []) {
    const task = record(value);
    if (!task || !text(task.id) || !text(task.title) || taskIds.has(task.id)) continue;
    taskIds.add(task.id);
    tasks.push({ id: task.id, title: task.title.trim(), done: task.done === true });
    if (tasks.length === 100) break;
  }
  const timer = validateRestoredTimer(source.timer, now) ?? createTimer({ durationMs: settings.focus * 60000 });
  const savedSession = record(source.session);
  const session: FocusSession | null = timer.status === 'idle' ? null : {
    id: text(savedSession?.id) ? savedSession.id : `restored-${timer.mode}-${timer.startedAt}`,
    task: text(savedSession?.task) ? savedSession.task.trim() : 'Время для себя',
    settledAt: timestamp(savedSession?.settledAt) && savedSession.settledAt <= now ? savedSession.settledAt : null,
  };
  return { version: 2, revision: integer(source.revision, 0, Number.MAX_SAFE_INTEGER - 1, 0), settings, timer, tasks, session,
    selectedTask: typeof source.selectedTask === 'string' && tasks.some(task => task.id === source.selectedTask && !task.done) ? source.selectedTask : null,
    history: cleanHistory(source.history, now) };
}

export function localDay(timestampMs = Date.now()): string {
  const date = new Date(timestampMs);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getFocusStats(state: FocusState, now = Date.now()): FocusStats {
  const day = localDay(now);
  const today = state.history.filter(item => localDay(item.endedAt) === day);
  return { todayMinutes: Math.round(today.reduce((sum, item) => sum + item.durationMs, 0) / 60000),
    todaySessions: today.length, goal: state.settings.goal, latestSession: state.history[0] ?? null };
}

export function selectedTaskTitle(state: FocusState): string {
  return state.tasks.find(task => task.id === state.selectedTask && !task.done)?.title ?? 'Время для себя';
}

export function activeTaskTitle(state: FocusState): string {
  return state.timer.status === 'idle' ? selectedTaskTitle(state) : state.session?.task ?? selectedTaskTitle(state);
}

/** Used to reject an action from a tab that still displays an older timer. */
export function timerToken(state: FocusState): string {
  const timer = state.timer;
  return JSON.stringify([state.session?.id ?? null, timer.mode, timer.status, timer.durationMs,
    timer.remainingMs, timer.startedAt, timer.endsAt, timer.completedAt]);
}

export interface FocusCompletion { id: string; mode: FocusMode }
export type FocusAction =
  | { type: 'settle' }
  | { type: 'toggle'; expectedTimer: string; sessionId: string }
  | { type: 'reset'; expectedTimer: string; mode?: FocusMode }
  | { type: 'next'; expectedTimer: string }
  | { type: 'addTask'; id: string; title: string }
  | { type: 'toggleTask' | 'selectTask' | 'removeTask'; id: string }
  | { type: 'settings'; settings: Partial<FocusSettings> }
  | { type: 'toggleSound' };

export interface FocusTransition {
  state: FocusState;
  completed: FocusCompletion | null;
  accepted: boolean;
  notice: string | null;
}

function settleState(input: FocusState, now: number): { state: FocusState; completed: FocusCompletion | null } {
  const timer = updateTimer(input.timer, now);
  let state = timer === input.timer ? input : { ...input, timer };
  if (timer.status !== 'completed' || timer.completedAt === null || !state.session) return { state, completed: null };
  const settled = state.session.settledAt === timer.completedAt;
  const alreadyRecorded = state.history.some(item => item.id === state.session?.id);
  if (settled && (timer.mode !== 'focus' || alreadyRecorded)) return { state, completed: null };
  const session = { ...state.session, settledAt: timer.completedAt };
  state = { ...state, session, history: timer.mode === 'focus' && !alreadyRecorded
    ? cleanHistory([{ id: session.id, task: session.task, durationMs: timer.durationMs, endedAt: timer.completedAt }, ...state.history], now)
    : state.history };
  return { state, completed: !settled && !alreadyRecorded ? { id: session.id, mode: timer.mode } : null };
}

/** Always pass the latest persisted state, under the shared browser lock. */
export function reduceFocusState(input: FocusState, action: FocusAction, now = Date.now()): FocusTransition {
  const initialToken = timerToken(input);
  const settled = settleState(input, now);
  let state = settled.state;
  let accepted = true;
  let notice: string | null = null;
  const reset = (mode: FocusMode) => {
    state = { ...state, timer: createTimer({ mode, durationMs: state.settings[mode] * 60000 }), session: null };
  };
  if ('expectedTimer' in action && action.expectedTimer !== initialToken && action.expectedTimer !== timerToken(state)) {
    return { state, completed: settled.completed, accepted: false,
      notice: settled.completed ? null : 'Таймер изменился в другой вкладке. Показана актуальная сессия.' };
  }
  switch (action.type) {
    case 'settle': break;
    case 'toggle': {
      // A delayed click on Pause must finish an expired session, not start a new one.
      if (input.timer.status === 'running' && state.timer.status === 'completed') break;
      if (state.timer.status === 'completed') reset(state.timer.mode);
      if (state.timer.status === 'running') state = { ...state, timer: pauseTimer(state.timer, now) };
      else {
        const session = state.timer.status === 'idle'
          ? { id: action.sessionId, task: selectedTaskTitle(state), settledAt: null } : state.session;
        state = { ...state, timer: startTimer(state.timer, now), session };
      }
      break;
    }
    case 'reset': reset(action.mode ?? state.timer.mode); break;
    case 'next': {
      const count = getFocusStats(state, now).todaySessions;
      reset(state.timer.mode === 'focus' ? count > 0 && count % 4 === 0 ? 'long' : 'short' : 'focus');
      break;
    }
    case 'addTask': {
      const title = action.title.trim();
      if (!text(title) || !text(action.id)) { accepted = false; notice = 'Название задачи — от 1 до 100 символов.'; break; }
      if (state.tasks.some(task => task.id === action.id)) { accepted = false; break; }
      if (state.tasks.length >= 100) { accepted = false; notice = 'Список заполнен. Удали несколько завершённых задач.'; break; }
      state = { ...state, tasks: [...state.tasks, { id: action.id, title, done: false }], selectedTask: state.selectedTask ?? action.id };
      break;
    }
    case 'toggleTask': {
      const task = state.tasks.find(item => item.id === action.id);
      if (!task) { accepted = false; break; }
      state = { ...state, tasks: state.tasks.map(item => item.id === action.id ? { ...item, done: !item.done } : item),
        selectedTask: state.selectedTask === action.id && !task.done ? null : state.selectedTask };
      break;
    }
    case 'selectTask': {
      if (!state.tasks.some(task => task.id === action.id && !task.done)) { accepted = false; break; }
      state = { ...state, selectedTask: action.id };
      if (state.timer.status !== 'idle') notice = 'Выбрано для следующей сессии. Текущая задача не меняется.';
      break;
    }
    case 'removeTask':
      state = { ...state, tasks: state.tasks.filter(task => task.id !== action.id),
        selectedTask: state.selectedTask === action.id ? null : state.selectedTask };
      break;
    case 'settings': {
      const settings = parseFocusSettings({ ...state.settings, ...action.settings });
      state = { ...state, settings, timer: state.timer.status === 'idle'
        ? createTimer({ mode: state.timer.mode, durationMs: settings[state.timer.mode] * 60000 }) : state.timer };
      notice = state.timer.status === 'idle' ? 'Твой ритм сохранён.' : 'Настройки сохранены для следующей сессии.';
      break;
    }
    case 'toggleSound':
      state = { ...state, settings: { ...state.settings, sound: !state.settings.sound } };
      notice = state.settings.sound ? 'В конце сессии прозвучит мягкий сигнал.' : 'Звук завершения выключен.';
      break;
  }
  return { state, completed: settled.completed, accepted, notice };
}
