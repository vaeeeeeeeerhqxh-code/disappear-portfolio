'use client'

import type { CSSProperties } from 'react'
import { countLabel } from './time-label'
import styles from './focus.module.css'

function teethPath(radius: number, teeth: number) {
  const points = Array.from({ length: teeth * 4 }, (_, index) => {
    const angle = (index / (teeth * 4)) * Math.PI * 2
    const r = index % 4 === 1 || index % 4 === 2 ? radius : radius - 7
    const x = Math.round(Math.cos(angle) * r * 1000) / 1000
    const y = Math.round(Math.sin(angle) * r * 1000) / 1000
    return `${x.toFixed(3)},${y.toFixed(3)}`
  })
  return `M ${points.join(' L ')} Z`
}

function Gear({ x, y, radius, teeth = 18, reverse = false, speed = 28 }: { x: number; y: number; radius: number; teeth?: number; reverse?: boolean; speed?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={styles.gear} style={{ '--gear-duration': `${speed}s`, '--gear-direction': reverse ? 'reverse' : 'normal' } as CSSProperties}>
        <path d={teethPath(radius, teeth)} fill="url(#focus-gear-metal)" stroke="#a08751" strokeWidth=".65" />
        <circle r={radius - 12} fill="#151c16" stroke="#705b35" strokeWidth="1.5" />
        {[0, 60, 120, 180, 240, 300].map((angle) => <path key={angle} d={`M -3 -${radius - 14} H 3 L 5 -10 H -5 Z`} transform={`rotate(${angle})`} fill="url(#focus-gear-metal)" stroke="#94733d" strokeWidth=".4" />)}
        <circle r="11" fill="#292d20" stroke="#a3874d" />
        <circle r="4" fill="#121813" stroke="#62e3d3" strokeWidth=".65" />
      </g>
    </g>
  )
}

export function Chronometer({ remainingMs, durationMs, status, modeLabel, motion }: { remainingMs: number; durationMs: number; status: string; modeLabel: string; motion: boolean }) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0')
  const seconds = (totalSeconds % 60).toString().padStart(2, '0')
  const progress = Math.min(1, Math.max(0, 1 - remainingMs / durationMs))
  const statusText = status === 'running' ? 'Время становится делом' : status === 'paused' ? 'В своём ритме' : status === 'completed' ? 'Время вернуться к себе' : 'Начни с одного дела'

  return (
    <div className={styles.chronometer} data-status={status} data-motion={motion}>
      <div className={styles.dialHalo} />
      <svg className={styles.dial} viewBox="0 0 600 600" aria-hidden="true">
        <defs>
          <radialGradient id="focus-plate"><stop offset="0" stopColor="#263b2b" /><stop offset=".72" stopColor="#182219" /><stop offset="1" stopColor="#0e130f" /></radialGradient>
          <linearGradient id="focus-rim" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#5d4c2e" /><stop offset=".28" stopColor="#bd9e60" /><stop offset=".5" stopColor="#3d3624" /><stop offset=".77" stopColor="#a38b54" /><stop offset="1" stopColor="#3e3829" /></linearGradient>
          <linearGradient id="focus-gear-metal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#aa8d52" /><stop offset=".4" stopColor="#5b4a2e" /><stop offset=".72" stopColor="#8b7446" /><stop offset="1" stopColor="#312d21" /></linearGradient>
          <radialGradient id="focus-light"><stop stopColor="#79f4d9" stopOpacity=".28" /><stop offset=".3" stopColor="#62e3d3" stopOpacity=".09" /><stop offset="1" stopColor="#62e3d3" stopOpacity="0" /></radialGradient>
          <filter id="focus-glow"><feGaussianBlur stdDeviation="2.5" /></filter>
        </defs>
        <circle cx="300" cy="300" r="282" fill="none" stroke="#685334" strokeOpacity=".4" strokeWidth=".7" />
        <circle cx="300" cy="300" r="270" fill="none" stroke="#a3874f" strokeOpacity=".25" strokeDasharray="2 12" />
        <path className={styles.energyChannel} d="M300 30V97M30 300H98M502 300H570M300 504V570" stroke="#62e3d3" strokeWidth="1" strokeDasharray="3 15" />
        <Gear x={154} y={154} radius={64} teeth={23} reverse speed={44} />
        <Gear x={448} y={450} radius={62} teeth={22} reverse speed={43} />
        <Gear x={444} y={150} radius={45} teeth={16} speed={31} />
        <Gear x={154} y={451} radius={45} teeth={16} speed={31} />
        <circle cx="300" cy="300" r="233" fill="none" stroke="url(#focus-rim)" strokeWidth="9" />
        <circle cx="300" cy="300" r="228" fill="none" stroke="#090e0b" strokeWidth="4" />
        <circle cx="300" cy="300" r="223" fill="url(#focus-plate)" stroke="url(#focus-rim)" strokeWidth="2" />
        <g className={styles.indexRing}>
          {Array.from({ length: 120 }, (_, index) => <line key={index} x1="300" y1={index % 10 === 0 ? 79 : index % 5 === 0 ? 83 : 88} x2="300" y2={index % 10 === 0 ? 97 : 95} transform={`rotate(${index * 3} 300 300)`} stroke={index % 5 === 0 ? '#b6a372' : '#716b48'} strokeWidth={index % 10 === 0 ? '1.4' : '.6'} />)}
        </g>
        <g className={styles.romanNumbers} fill="#b1a27b" textAnchor="middle" fontSize="18"><text x="300" y="128">XII</text><text x="479" y="306">III</text><text x="300" y="485">VI</text><text x="121" y="306">IX</text></g>
        <circle cx="300" cy="300" r="190" fill="none" stroke="#827146" strokeOpacity=".25" strokeWidth=".7" />
        <circle cx="300" cy="300" r="180" fill="none" stroke="#426455" strokeOpacity=".25" strokeWidth="1.4" />
        <circle className={styles.progressGlow} cx="300" cy="300" r="190" fill="none" stroke="#62e3d3" strokeWidth="5" pathLength="100" strokeDasharray="100" strokeDashoffset={progress * 100} transform="rotate(-90 300 300)" filter="url(#focus-glow)" />
        <circle className={styles.progressRing} cx="300" cy="300" r="190" fill="none" stroke="#7ee9ce" strokeWidth="1.5" pathLength="100" strokeDasharray="100" strokeDashoffset={progress * 100} transform="rotate(-90 300 300)" />
        <g transform={`rotate(${progress * 360} 300 300)`}><circle cx="300" cy="110" r="6" fill="#62e3d3" opacity=".5" filter="url(#focus-glow)" /><circle cx="300" cy="110" r="2.5" fill="#bdfff0" /></g>
        <g className={styles.slowOrbit}><path d="M300 56a244 244 0 0 1 172 72" stroke="#b69c61" strokeWidth="1.4" fill="none" /><circle cx="472" cy="128" r="2" fill="#c2aa6d" /><path d="M300 544a244 244 0 0 1-172-72" stroke="#b69c61" strokeWidth="1.4" fill="none" /></g>
        {[0, 90, 180, 270].map((angle) => <g key={angle} transform={`rotate(${angle} 300 300)`}><path d="M290 67 300 51 310 67 300 79Z" fill="#1b2118" stroke="url(#focus-rim)" /><path d="M300 58V72" stroke="#a78e52" strokeWidth="1" /></g>)}
        <circle className={styles.coreBloom} cx="300" cy="177" r="75" fill="url(#focus-light)" />
        <g className={styles.cube} fill="none" strokeWidth="1"><path d="m300 155 18 10v22l-18 11-18-11v-22Z" stroke="#76e3cc" /><path d="m282 165 18 11 18-11M300 176v22M300 155v21" stroke="#76e3cc" strokeOpacity=".55" /><path d="m300 164 9 5v12l-9 5-9-5v-12Z" stroke="#a6ffe8" strokeOpacity=".8" /></g>
        <path d="M265 402h22l13 9 13-9h22M280 411h7l13 9 13-9h7" fill="none" stroke="#927747" strokeWidth=".65" />
      </svg>
      <div className={styles.timerFace}>
        <span className={styles.modeLabel}>{modeLabel}</span>
        <output className={styles.timerDigits} aria-label={`До конца: ${Number(minutes)} ${countLabel(Number(minutes), ['минута', 'минуты', 'минут'])} ${Number(seconds)} ${countLabel(Number(seconds), ['секунда', 'секунды', 'секунд'])}`} role="timer"><span>{minutes}</span><span className={styles.colon}>:</span><span>{seconds}</span></output>
        <span className={styles.timerStatus}>{statusText}</span>
      </div>
    </div>
  )
}
