'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export function CopyPhone({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-muted-foreground transition-colors hover:border-teal hover:text-teal"
        aria-label="Скопировать номер телефона"
        title="Скопировать номер"
      >
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      </button>
      <span className="sr-only" role="status">
        {copied ? 'Номер скопирован' : ''}
      </span>
    </>
  )
}
