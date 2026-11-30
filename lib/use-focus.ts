'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FOCUS_STORAGE_KEY, activeTaskTitle as getActiveTaskTitle, createFocusState,
  getFocusStats, localDay, reduceFocusState, remainingTime, restoreFocusState, timerToken,
  type FocusAction, type FocusMode, type FocusSettings, type FocusState, type FocusTransition,
} from './focus-timer';

const STORAGE_NOTICE = 'Сохранение недоступно. Таймер работает, пока открыта эта вкладка.';
const LOCK_NAME = `${FOCUS_STORAGE_KEY}.write`;

function newId(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** Local-only state. Every write re-reads the latest snapshot inside a shared lock. */
export function useFocus() {
  const [state, setState] = useState<FocusState>(createFocusState);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const stateRef = useRef(state);
  const mounted = useRef(false);
  const storageAvailable = useRef(true);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const settling = useRef(false);
  const audio = useRef<AudioContext | null>(null);

  const prepareAudio = useCallback((force = false) => {
    if (!force && !stateRef.current.settings.sound) return;
    try {
      const Audio = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      if (!audio.current || audio.current.state === 'closed') audio.current = new Audio();
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => undefined);
    } catch { /* Completion also has a persistent visual state. */ }
  }, []);

  const chime = useCallback(() => {
    const context = audio.current;
    if (!stateRef.current.settings.sound || !context || context.state !== 'running') return;
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const starts = context.currentTime + index * 0.18;
      oscillator.type = 'sine'; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, starts);
      gain.gain.linearRampToValueAtTime(0.045, starts + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, starts + 1.4);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(starts); oscillator.stop(starts + 1.5);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    });
  }, []);

  const transact = useCallback((action: FocusAction, notify = true): Promise<FocusTransition> => {
    const execute = (): FocusTransition => {
      const currentTime = Date.now();
      let raw: string | null = null;
      let base = stateRef.current;
      if (storageAvailable.current) {
        try {
          raw = localStorage.getItem(FOCUS_STORAGE_KEY);
          base = restoreFocusState(raw, currentTime);
        } catch { storageAvailable.current = false; }
      }
      const result = reduceFocusState(base, action, currentTime);
      let next = result.state;
      const canonical = JSON.stringify(next);
      if (canonical !== raw) {
        next = { ...next, revision: Math.min(Number.MAX_SAFE_INTEGER - 1, base.revision + 1) };
        if (storageAvailable.current) {
          try { localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(next)); }
          catch { storageAvailable.current = false; }
        }
      }
      stateRef.current = next;
      if (mounted.current) {
        setState(next); setNow(currentTime);
        if (!storageAvailable.current) setNotice(STORAGE_NOTICE);
        else if (notify && result.notice) setNotice(result.notice);
        else if (notify && result.completed) {
          setNotice(result.completed.mode === 'focus'
            ? 'Сессия завершена и сохранена. Время немного отдохнуть.'
            : 'Перерыв завершён. Можно вернуться к главному.');
        }
        if (notify && result.completed) chime();
      }
      return { ...result, state: next };
    };
    const withLock = async (): Promise<FocusTransition> => {
      // Web Locks serializes writes from all Focus tabs on this origin. The
      // fallback still re-reads storage for each action and rejects stale timers.
      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        return navigator.locks.request(LOCK_NAME, execute);
      }
      return execute();
    };
    const pending = queue.current.then(withLock, withLock);
    queue.current = pending.catch(() => undefined);
    return pending;
  }, [chime]);

  useEffect(() => {
    mounted.current = true;
    let active = true;
    void transact({ type: 'settle' }, false).then(() => {
      if (active) setReady(true);
    });
    const sync = () => {
      if (!active) return;
      void transact({ type: 'settle' }, false);
    };
    const onStorage = (event: StorageEvent) => {
      if ((event.key === FOCUS_STORAGE_KEY || event.key === null) && event.storageArea === localStorage) sync();
    };
    const tick = () => {
      if (!active) return;
      const currentTime = Date.now();
      if (!document.hidden) setNow(currentTime);
      const current = stateRef.current;
      if (!settling.current && ((current.timer.status === 'running' && remainingTime(current.timer, currentTime) === 0) ||
          (current.timer.status === 'completed' && current.session?.settledAt !== current.timer.completedAt))) {
        settling.current = true;
        void transact({ type: 'settle' }).finally(() => { settling.current = false; });
      }
    };
    const onVisible = () => { if (!document.hidden) { sync(); tick(); } };
    const interval = window.setInterval(tick, 250);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false; mounted.current = false;
      window.clearInterval(interval);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', sync);
      document.removeEventListener('visibilitychange', onVisible);
      if (audio.current && audio.current.state !== 'closed') void audio.current.close().catch(() => undefined);
      audio.current = null;
    };
  }, [transact]);

  useEffect(() => {
    if (!notice || notice === STORAGE_NOTICE) return;
    const timeout = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const startPause = useCallback(async () => {
    prepareAudio();
    await transact({ type: 'toggle', expectedTimer: timerToken(stateRef.current), sessionId: newId() });
  }, [prepareAudio, transact]);
  const reset = useCallback(async (mode?: FocusMode, expectedToken?: string) => {
    await transact({ type: 'reset', expectedTimer: expectedToken ?? timerToken(stateRef.current), mode });
  }, [transact]);
  const selectMode = useCallback(async (mode: FocusMode, expectedToken?: string) => {
    if (stateRef.current.timer.mode === mode) return;
    await transact({ type: 'reset', expectedTimer: expectedToken ?? timerToken(stateRef.current), mode });
  }, [transact]);
  const nextMode = useCallback(async () => {
    await transact({ type: 'next', expectedTimer: timerToken(stateRef.current) });
  }, [transact]);
  const addTask = useCallback(async (title: string): Promise<boolean> => {
    return (await transact({ type: 'addTask', title, id: newId() })).accepted;
  }, [transact]);
  const toggleTask = useCallback(async (id: string) => { await transact({ type: 'toggleTask', id }); }, [transact]);
  const selectTask = useCallback(async (id: string) => { await transact({ type: 'selectTask', id }); }, [transact]);
  const removeTask = useCallback(async (id: string) => { await transact({ type: 'removeTask', id }); }, [transact]);
  const updateSettings = useCallback(async (settings: Partial<FocusSettings>) => {
    await transact({ type: 'settings', settings });
  }, [transact]);
  const toggleSound = useCallback(async () => {
    if (!stateRef.current.settings.sound) prepareAudio(true);
    await transact({ type: 'toggleSound' });
  }, [prepareAudio, transact]);
  const clearNotice = useCallback(() => setNotice(null), []);
  const day = localDay(now);
  const stats = useMemo(() => getFocusStats(state, now), [state.history, state.settings.goal, day]);

  return { ready, state, remainingMs: remainingTime(state.timer, now), stats,
    activeTaskTitle: getActiveTaskTitle(state), notice, startPause, reset, selectMode, nextMode,
    addTask, toggleTask, selectTask, removeTask, updateSettings, toggleSound, clearNotice };
}
