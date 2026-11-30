'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ChevronDown, Circle, Clock3, Hourglass, Leaf, Pause, Play, Plus, RotateCcw, Settings2, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import { useFocus } from '@/lib/use-focus'
import { timerToken, type FocusMode } from '@/lib/focus-timer'
import { Chronometer } from './chronometer'
import { countLabel } from './time-label'
import styles from './focus.module.css'

const modes: { key: FocusMode; label: string; short: string }[] = [
  { key: 'focus', label: 'Фокус', short: 'Фокус' },
  { key: 'short', label: 'Короткий перерыв', short: 'Перерыв' },
  { key: 'long', label: 'Длинный перерыв', short: 'Долгий' },
]

function formatSessionDate(timestamp: number) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(timestamp)
}

export function FocusApp() {
  const { ready, state, remainingMs, stats, activeTaskTitle, notice, startPause, reset, selectMode, nextMode, addTask, toggleTask, selectTask, removeTask, updateSettings, toggleSound, clearNotice } = useFocus()
  const [motion, setMotion] = useState(true)
  const [visible, setVisible] = useState(true)
  const [draft, setDraft] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [historyExpanded, setHistoryExpanded] = useState(false)
  const [resetTarget, setResetTarget] = useState<FocusMode | 'current' | null>(null)
  const resetToken = useRef<string | undefined>(undefined)
  const confirmation = useRef<HTMLDialogElement>(null)
  const taskInput = useRef<HTMLInputElement>(null)
  const running = state.timer.status === 'running'
  const paused = state.timer.status === 'paused'
  const completed = state.timer.status === 'completed'
  const selectedMode = modes.find((mode) => mode.key === state.timer.mode) ?? modes[0]
  const isWorking = running || paused
  const activeTaskName = activeTaskTitle || 'Время для себя'

  useEffect(() => {
    const onVisibility = () => setVisible(!document.hidden)
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (resetTarget !== null && confirmation.current && !confirmation.current.open) confirmation.current.showModal()
  }, [resetTarget])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || confirmation.current?.open) return
      const target = event.target
      if (target instanceof Element && target.closest('input, textarea, button, a, select, summary, [contenteditable="true"]')) return
      event.preventDefault()
      if (ready) void startPause()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [startPause, ready])

  function requestReset(target: FocusMode | 'current') {
    if (isWorking) {
      resetToken.current = timerToken(state)
      setResetTarget(target)
    } else if (target === 'current') {
      void reset()
    } else {
      void selectMode(target)
    }
  }

  function confirmReset() {
    if (resetTarget === 'current') void reset(undefined, resetToken.current)
    else if (resetTarget) void selectMode(resetTarget, resetToken.current)
    confirmation.current?.close()
    setResetTarget(null)
  }

  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await addTask(draft)) {
      setDraft('')
      taskInput.current?.focus()
    }
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void updateSettings({ focus: Number(form.get('focus')), short: Number(form.get('short')), long: Number(form.get('long')), goal: Number(form.get('goal')) })
    setSettingsOpen(false)
  }

  const mainLabel = running ? 'Пауза' : paused ? 'Продолжить' : completed ? 'Начать снова' : state.timer.mode === 'focus' ? 'Начать фокус' : 'Начать перерыв'
  const recentHistory = historyExpanded ? state.history : state.history.slice(0, 4)

  return (
    <div className={styles.app} data-motion={motion && visible}>
      <a className={styles.skip} href="#focus-timer">К таймеру</a>
      <div className={styles.background} aria-hidden="true"><div className={styles.ambientLight} /><div className={styles.grain} /></div>
      <div className={styles.shell}>
        <header className={styles.header}>
          <Link href="/" className={styles.portfolioLink}><span className={styles.brand}>disappear</span><span>Портфолио</span></Link>
          <div className={styles.headerTitle}><span className={styles.headerLine} />focus<span className={styles.headerLine} /></div>
          <div className={styles.headerActions}>
            <button type="button" className={styles.iconButton} onClick={() => void toggleSound()} aria-label={state.settings.sound ? 'Выключить звук завершения' : 'Включить звук завершения'} title={state.settings.sound ? 'Выключить звук завершения' : 'Включить звук завершения'} aria-pressed={state.settings.sound} disabled={!ready}>{state.settings.sound ? <Volume2 /> : <VolumeX />}</button>
            <button type="button" className={styles.motionButton} onClick={() => setMotion((value) => !value)} aria-label={motion ? 'Выключить анимацию' : 'Включить анимацию'} aria-pressed={motion}>{motion ? <Pause /> : <Play />}<span>{motion ? 'Выключить анимацию' : 'Включить анимацию'}</span></button>
          </div>
        </header>

        <main>
          <section className={styles.intro} aria-labelledby="focus-title">
            <div><p className={styles.eyebrow}>ВРЕМЯ ДЛЯ СОСРЕДОТОЧЕННОСТИ</p><h1 id="focus-title">Одно дело.<br /><em>Твой ритм.</em></h1></div>
            <p className={styles.introNote}>Внешний мир может подождать.<br />{' '}Выбери важное и дай ему время.</p>
          </section>

          <div className={styles.workspace}>
            <section id="focus-timer" className={styles.timerPanel} aria-label="Таймер фокуса" tabIndex={-1}>
              <div className={styles.modes} role="group" aria-label="Режим таймера">{modes.map((mode) => <button key={mode.key} type="button" onClick={() => state.timer.mode !== mode.key && requestReset(mode.key)} className={state.timer.mode === mode.key ? styles.modeActive : ''} aria-pressed={state.timer.mode === mode.key} aria-label={`${mode.label}, ${state.settings[mode.key]} ${countLabel(state.settings[mode.key], ['минута', 'минуты', 'минут'])}`} disabled={!ready}><span>{mode.short}</span><span className={styles.modeMinutes}>{state.settings[mode.key]} мин</span></button>)}</div>
              <Chronometer remainingMs={remainingMs} durationMs={state.timer.durationMs} status={state.timer.status} modeLabel={selectedMode.label} motion={motion && visible} />
              <div className={styles.timerActions}><button type="button" className={styles.primaryButton} onClick={() => void startPause()} disabled={!ready}>{running ? <Pause /> : <Play />}<span>{ready ? mainLabel : 'Загрузка…'}</span></button><button type="button" className={`${styles.iconButton} ${styles.resetButton}`} onClick={() => requestReset('current')} aria-label="Сбросить таймер" title="Сбросить таймер" disabled={!ready || state.timer.status === 'idle'}><RotateCcw /></button></div>
              {completed ? <div className={styles.completion} role="status"><span>{state.timer.mode === 'focus' ? 'Сессия завершена. Дай себе немного отдыха.' : 'Перерыв окончен. Можно вернуться к делу.'}</span><button type="button" onClick={() => void nextMode()}>{state.timer.mode === 'focus' ? 'Выбрать перерыв' : 'Вернуться к фокусу'}</button></div> : <p className={styles.shortcut}><kbd>Пробел</kbd> начать или поставить на паузу</p>}
              <div className={styles.sessionTask}><span className={styles.sessionTaskLabel}>{isWorking ? 'ТЕКУЩАЯ СЕССИЯ' : 'В ФОКУСЕ'}</span><p>{activeTaskName}</p>{isWorking && <span className={styles.sessionHint}>Выбор другой задачи применится к следующей сессии.</span>}</div>
            </section>

            <aside className={styles.sidebar} aria-label="Задачи и дневная цель">
              <section className={styles.tasksSection} aria-labelledby="tasks-title">
                <div className={styles.sectionTop}><p className={styles.eyebrow}>НАМЕРЕНИЕ</p><span className={styles.thinOrnament} aria-hidden="true" /></div>
                <h2 id="tasks-title">Что сейчас <em>важно?</em></h2>
                <p className={styles.sectionCopy}>Выбери одно дело. Остальное подождёт.</p>
                <form className={styles.taskForm} onSubmit={submitTask}><label className={styles.srOnly} htmlFor="new-focus-task">Новая задача</label><input id="new-focus-task" ref={taskInput} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={100} placeholder="Например, разобраться с Java" autoComplete="off" disabled={!ready} required /><button type="submit" aria-label="Добавить задачу" disabled={!ready || !draft.trim()}><Plus /></button></form>
                {state.tasks.length === 0 ? <div className={styles.emptyTasks}><div className={styles.emptyEmblem} aria-hidden="true"><Circle /><span /></div><p>Пока здесь тихо.</p><span>Добавь задачу — или просто начни сессию.</span></div> : <ul className={styles.taskList}>{state.tasks.map((task) => <li key={task.id} className={`${task.done ? styles.taskDone : ''} ${state.selectedTask === task.id ? styles.taskSelected : ''}`}>
                  <label className={styles.taskCheckbox}><input type="checkbox" checked={task.done} onChange={() => void toggleTask(task.id)} aria-label={`Отметить задачу «${task.title}» ${task.done ? 'невыполненной' : 'выполненной'}`} /><span aria-hidden="true">{task.done && <Check />}</span></label>
                  <button type="button" className={styles.taskName} disabled={task.done} onClick={() => void selectTask(task.id)} aria-pressed={state.selectedTask === task.id} aria-label={`Выбрать задачу «${task.title}»`}><span>{task.title}</span>{state.selectedTask === task.id && !task.done && <span className={styles.selectedLabel}>{isWorking ? 'Следующая' : 'Выбрана'}</span>}</button>
                  <button type="button" className={styles.deleteTask} onClick={() => void removeTask(task.id)} aria-label={`Удалить задачу «${task.title}»`} title="Удалить задачу"><Trash2 /></button>
                </li>)}</ul>}
              </section>

              <section className={styles.todaySection} aria-labelledby="today-title"><div className={styles.sectionTop}><h2 id="today-title">Сегодня</h2><span className={styles.eyebrow}>МАЛЕНЬКИЕ ШАГИ</span></div><div className={styles.statistics}><div><strong>{stats.todayMinutes}<span> мин</span></strong><span>в сосредоточенности</span></div><div><strong>{stats.todaySessions}<span> / {stats.goal}</span></strong><span>сессии фокуса</span></div></div><div className={styles.goalTrack} role="progressbar" aria-label="Дневная цель" aria-valuemin={0} aria-valuemax={stats.goal} aria-valuenow={Math.min(stats.todaySessions, stats.goal)}>{Array.from({ length: stats.goal }, (_, index) => <span key={index} data-complete={index < stats.todaySessions} />)}</div><p className={styles.goalCaption}>{stats.todaySessions >= stats.goal ? 'Дневная цель достигнута. Оставь время на отдых.' : stats.todaySessions ? 'Уже есть начало. Продолжай в своём ритме.' : 'Первое завершённое дело начнёт твою историю.'}</p></section>

              <section className={styles.settingsSection}><button type="button" className={styles.settingsToggle} onClick={() => setSettingsOpen((value) => !value)} aria-expanded={settingsOpen} aria-controls="focus-settings"><Settings2 /><span>Настроить свой ритм</span><ChevronDown className={settingsOpen ? styles.chevronOpen : ''} /></button>{settingsOpen && <div id="focus-settings" className={styles.settingsBody}><p>Длительность меняется со следующей сессии.</p><form onSubmit={saveSettings} key={`${state.settings.focus}-${state.settings.short}-${state.settings.long}-${state.settings.goal}`}><div className={styles.settingsFields}><label>Фокус, мин<input name="focus" type="number" min="1" max="120" step="1" defaultValue={state.settings.focus} required /></label><label>Перерыв, мин<input name="short" type="number" min="1" max="60" step="1" defaultValue={state.settings.short} required /></label><label>Долгий, мин<input name="long" type="number" min="1" max="60" step="1" defaultValue={state.settings.long} required /></label><label>Сессий в день<input name="goal" type="number" min="1" max="12" step="1" defaultValue={state.settings.goal} required /></label></div><button type="submit" className={styles.smallButton}>Сохранить настройки</button></form></div>}</section>
            </aside>
          </div>

          <section className={styles.history} aria-labelledby="history-title"><div className={styles.historyHeading}><div><p className={styles.eyebrow}>ВРЕМЯ, КОТОРОЕ СТАЛО ДЕЛОМ</p><h2 id="history-title">Журнал фокуса</h2></div><span className={styles.historyNote}>Только завершённые сессии</span></div>{state.history.length === 0 ? <div className={styles.emptyHistory}><Hourglass aria-hidden="true" /><p>Здесь останется то, чему ты уделил время.<span>Заверши первую сессию, чтобы начать историю.</span></p></div> : <><ol className={styles.historyList}>{recentHistory.map((session) => <li key={session.id}><span className={styles.historyIcon}><Check aria-hidden="true" /></span><div className={styles.historyTask}>{session.task || 'Время для себя'}<time dateTime={new Date(session.endedAt).toISOString()}>{formatSessionDate(session.endedAt)}</time></div><span className={styles.historyDuration}><Clock3 aria-hidden="true" />{Math.round(session.durationMs / 60000)} мин</span></li>)}</ol>{state.history.length > 4 && <button type="button" className={styles.historyMore} onClick={() => setHistoryExpanded((value) => !value)} aria-expanded={historyExpanded}>{historyExpanded ? 'Свернуть журнал' : `Все сессии · ${state.history.length}`}<ChevronDown className={historyExpanded ? styles.chevronOpen : ''} /></button>}</>}</section>
        </main>

        <footer className={styles.footer}><span><Leaf aria-hidden="true" />Не нужно успеть всё. Достаточно начать с одного.</span><span>Сохраняется в этом браузере</span></footer>
      </div>

      <dialog ref={confirmation} className={styles.confirmDialog} aria-labelledby="focus-reset-title" onClose={() => setResetTarget(null)} onCancel={() => setResetTarget(null)}><button type="button" className={styles.dialogClose} aria-label="Закрыть" onClick={() => confirmation.current?.close()}><X /></button><p className={styles.eyebrow}>ТЕКУЩАЯ СЕССИЯ</p><h2 id="focus-reset-title">Начать заново?</h2><p>Текущий отсчёт сбросится. Незавершённая сессия не попадёт в журнал. Твои задачи сохранятся.</p><div className={styles.dialogActions}><button type="button" className={styles.smallButton} onClick={() => confirmation.current?.close()}>Вернуться</button><button type="button" className={styles.primaryButton} onClick={confirmReset}>Сбросить</button></div></dialog>
      {notice && <div className={styles.notice} role="status"><span>{notice}</span><button type="button" aria-label="Закрыть сообщение" onClick={clearNotice}><X /></button></div>}
    </div>
  )
}
