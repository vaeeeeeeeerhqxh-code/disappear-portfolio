import type { Metadata } from 'next'
import { FocusApp } from '@/components/focus/focus-app'

export const metadata: Metadata = {
  title: 'Focus — время для главного · disappear',
  description: 'Тихое место для сосредоточенной работы. Таймер, задачи и история сессий в ритме часового механизма.',
}

export default function FocusPage() {
  return <FocusApp />
}
