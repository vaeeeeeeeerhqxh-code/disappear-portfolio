'use client'

import { useEffect, useState } from 'react'
import { Menu, Pause, Play, X } from 'lucide-react'
import { SECTIONS } from '@/lib/content'
import { useMotion } from './motion-provider'

const NAV = SECTIONS.slice(1)

export function SiteHeader() {
  const { motion, toggleMotion } = useMotion()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const motionLabel = motion ? 'Выключить анимацию' : 'Включить анимацию'

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-6 px-5 md:px-10">
        <a href="#top" className="font-display text-2xl leading-none tracking-tight text-foreground">
          disappear
        </a>

        <nav aria-label="Разделы" className="hidden md:block">
          <ul className="flex items-center gap-7 text-sm">
            {NAV.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  data-nav={s.id}
                  className="group flex items-baseline gap-1.5 text-muted-foreground transition-colors hover:text-foreground aria-[current=true]:text-foreground"
                >
                  <span className="font-display text-xs text-brass group-aria-[current=true]:text-teal">
                    {s.numeral}
                  </span>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMotion}
            aria-label={motionLabel}
            title={motionLabel}
            data-motion={motion ? 'on' : 'off'}
            className="flex h-10 items-center gap-2 rounded-full border border-line px-3.5 text-xs text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
          >
            {motion ? <Pause className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
            <span className="lg:hidden" aria-hidden="true">
              {motion ? 'Пауза' : 'Движение'}
            </span>
            <span className="hidden lg:inline" aria-hidden="true">
              {motionLabel}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className="flex size-10 items-center justify-center rounded-full border border-line text-foreground md:hidden"
          >
            {open ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
            <span className="sr-only">{open ? 'Закрыть меню' : 'Открыть меню'}</span>
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Разделы" className="border-t border-line bg-background/95 backdrop-blur md:hidden">
          <ul className="flex flex-col px-5 py-3">
            {NAV.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={() => setOpen(false)}
                  className="flex items-baseline gap-3 py-3 font-display text-3xl text-foreground"
                >
                  <span className="w-8 text-sm text-brass">{s.numeral}</span>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}
