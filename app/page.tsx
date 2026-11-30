import { MotionProvider } from '@/components/site/motion-provider'
import { SiteHeader } from '@/components/site/site-header'
import { Scene } from '@/components/site/scene'
import { Hero } from '@/components/site/hero'
import { About, Skills } from '@/components/site/about-skills'
import { Lab } from '@/components/site/lab'
import { Projects } from '@/components/site/projects'
import { Contact } from '@/components/site/contact'

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

export default function Page() {
  return (
    <MotionProvider>
      <a
        href="#about"
        className="sr-only z-[60] rounded bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Перейти к содержанию
      </a>
      <SiteHeader />
      <div className="relative">
        <main>
          <Hero />
          <Scene farImage={`${BASE}/images/far-ruins.webp`} />
          <About />
          <Skills />
          <Lab />
          <Projects />
          <Contact />
        </main>
      </div>
    </MotionProvider>
  )
}
