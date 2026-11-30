import Link from 'next/link'
import styles from './focus-project.module.css'

export function FocusProject() {
  return (
    <article id="project-focus" aria-labelledby="project-focus-title" className={`reveal ${styles.card}`} style={{ '--d': 7 } as React.CSSProperties}>
      <div className={styles.instrument} aria-hidden="true">
        <svg viewBox="0 0 240 240" fill="none">
          <defs>
            <radialGradient id="focus-preview-glow">
              <stop stopColor="#62e3d3" stopOpacity=".2" />
              <stop offset="1" stopColor="#62e3d3" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="120" cy="120" r="118" fill="url(#focus-preview-glow)" />
          <circle cx="120" cy="120" r="95" stroke="#c09a5c" strokeOpacity=".24" />
          <circle cx="120" cy="120" r="84" stroke="#c09a5c" strokeOpacity=".7" strokeWidth="8" strokeDasharray="1 7.8" />
          <g className={styles.ring}>
            <circle cx="120" cy="120" r="73" stroke="#c09a5c" strokeOpacity=".35" />
            <path d="M47 120a73 73 0 0 1 73-73" stroke="#62e3d3" strokeWidth="2" />
            <circle cx="47" cy="120" r="3" fill="#62e3d3" />
          </g>
          <circle cx="120" cy="120" r="60" fill="#12150f" stroke="#c09a5c" strokeOpacity=".3" />
          <path d="M120 92v28l23 15" stroke="#e8e1cc" strokeWidth="2" strokeLinecap="round" />
          <circle cx="120" cy="120" r="4" fill="#62e3d3" />
        </svg>
      </div>
      <div className={styles.copy}>
        <span className={styles.eyebrow}>Инструмент для себя</span>
        <h3 id="project-focus-title">Focus</h3>
        <p>Одна задача. Немного тишины. Таймер, который помогает отдать время важному.</p>
        <span className={styles.details}>Сессии · задачи · история</span>
      </div>
      <Link href="/focus/" className={styles.open}>Открыть Focus</Link>
    </article>
  )
}
