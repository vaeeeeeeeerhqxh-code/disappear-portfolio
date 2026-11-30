import type { Ref } from 'react'
import { SECTIONS } from '@/lib/content'

export type DialRefs = {
  arc: Ref<SVGCircleElement>
  ringOuter: Ref<SVGGElement>
  ringInner: Ref<SVGGElement>
  sweep: Ref<SVGGElement>
  hand: Ref<SVGGElement>
  core: Ref<SVGGElement>
}

const TICKS = Array.from({ length: 60 }, (_, i) => i)
const DOTS = Array.from({ length: 12 }, (_, i) => i)

function polar(radius: number, degrees: number) {
  const rad = ((degrees - 90) * Math.PI) / 180
  return { x: +(Math.cos(rad) * radius).toFixed(2), y: +(Math.sin(rad) * radius).toFixed(2) }
}

export function DialFace({ refs }: { refs: DialRefs }) {
  return (
    <svg viewBox="-500 -500 1000 1000" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="dial-face" r="0.5">
          <stop offset="0%" stopColor="#232a1c" />
          <stop offset="70%" stopColor="#161a12" />
          <stop offset="100%" stopColor="#12150f" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="dial-glow" r="0.5">
          <stop offset="0%" stopColor="#62e3d3" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#62e3d3" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#62e3d3" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dial-brass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#d9b675" />
          <stop offset="55%" stopColor="#a8854c" />
          <stop offset="100%" stopColor="#6e5630" />
        </linearGradient>
      </defs>

      <circle r="500" fill="url(#dial-face)" />
      <circle r="470" fill="none" stroke="#c09a5c" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle
        ref={refs.arc}
        r="470"
        fill="none"
        stroke="#62e3d3"
        strokeWidth="3"
        strokeLinecap="round"
        pathLength={360}
        strokeDasharray="0 360"
        transform="rotate(-90)"
      />

      {TICKS.map((i) => {
        const major = i % 10 === 0
        const a = polar(major ? 418 : 440, i * 6)
        const b = polar(456, i * 6)
        return (
          <line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="#c09a5c"
            strokeOpacity={major ? 0.9 : 0.35}
            strokeWidth={major ? 3 : 1.25}
          />
        )
      })}

      {SECTIONS.map((section, i) => {
        const p = polar(372, i * 60)
        return (
          <text
            key={section.id}
            data-mark={i}
            x={p.x}
            y={p.y}
            textAnchor="middle"
            dominantBaseline="central"
            className="dial-mark font-display"
            fontSize="40"
            fill="#c09a5c"
            opacity="0.55"
          >
            {section.numeral}
          </text>
        )
      })}

      <g ref={refs.ringOuter}>
        <circle r="318" fill="none" stroke="#c09a5c" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 12" />
        <path
          d={`M ${polar(300, -40).x} ${polar(300, -40).y} A 300 300 0 0 1 ${polar(300, 40).x} ${polar(300, 40).y}`}
          fill="none"
          stroke="#c09a5c"
          strokeOpacity="0.6"
          strokeWidth="2"
        />
        <path
          d={`M ${polar(300, 140).x} ${polar(300, 140).y} A 300 300 0 0 1 ${polar(300, 200).x} ${polar(300, 200).y}`}
          fill="none"
          stroke="#62e3d3"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
      </g>

      <g ref={refs.ringInner}>
        <circle r="250" fill="none" stroke="#c09a5c" strokeOpacity="0.25" strokeWidth="1" />
        {DOTS.map((i) => {
          const p = polar(250, i * 30)
          return <circle key={i} cx={p.x} cy={p.y} r={i % 3 === 0 ? 6 : 3} fill="#c09a5c" fillOpacity="0.7" />
        })}
      </g>

      <g ref={refs.sweep}>
        <line x1="0" y1="40" x2="0" y2="-236" stroke="#62e3d3" strokeOpacity="0.7" strokeWidth="1.5" />
        <circle cx="0" cy="-236" r="4" fill="#62e3d3" />
      </g>

      <g ref={refs.hand}>
        <path d="M -9 70 L 0 -410 L 9 70 Z" fill="url(#dial-brass)" />
        <circle cy="92" r="16" fill="none" stroke="url(#dial-brass)" strokeWidth="5" />
      </g>

      <g ref={refs.core}>
        <circle r="120" fill="url(#dial-glow)" />
        <path d="M 0 -40 L 20 0 L 0 40 L -20 0 Z" fill="#62e3d3" fillOpacity="0.9" />
        <path d="M 0 -40 L 20 0 L 0 0 Z" fill="#e8fffb" fillOpacity="0.55" />
      </g>
      <circle r="11" fill="#d9b675" />
    </svg>
  )
}
