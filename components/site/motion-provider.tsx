'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'

type MotionContextValue = {
  motion: boolean
  toggleMotion: () => void
}

const MotionContext = createContext<MotionContextValue>({ motion: true, toggleMotion: () => {} })

// Motion is on from the first frame by explicit request; the header button is the single switch.
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [motion, setMotion] = useState(true)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('motion-off', !motion)
    root.classList.toggle('motion-on', motion)
  }, [motion])

  const toggleMotion = useCallback(() => setMotion((value) => !value), [])

  return <MotionContext.Provider value={{ motion, toggleMotion }}>{children}</MotionContext.Provider>
}

export function useMotion() {
  return useContext(MotionContext)
}
