import { ArrowUpRight } from 'lucide-react'
import { PROJECTS } from '@/lib/content'
import { SectionHeading } from './section-heading'

export function Projects() {
  return (
    <section id="projects" data-reveal className="relative z-10 px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto max-w-[90rem]">
        <div className="max-w-5xl">
          <SectionHeading numeral="V" title="Проекты" />
          <div className="grid gap-5 md:grid-cols-2">
            {PROJECTS.map((project, i) => (
              <article
                key={project.id}
                id={project.id}
                aria-labelledby={`${project.id}-title`}
                className="reveal flex scroll-mt-28 flex-col rounded-sm border border-line bg-surface/70 p-6 backdrop-blur-sm md:p-8"
                style={{ '--d': 3 + i * 2 } as React.CSSProperties}
              >
                <div className="mb-6 flex items-start justify-between gap-4">
                  <h3 id={`${project.id}-title`} className="font-display text-4xl leading-none text-foreground">
                    {project.name}
                  </h3>
                  <span
                    className={
                      project.isConcept
                        ? 'rounded-full border border-teal/60 px-3 py-1 text-xs text-teal'
                        : 'rounded-full border border-line px-3 py-1 text-xs text-muted-foreground'
                    }
                  >
                    {project.status}
                  </span>
                </div>

                <dl className="grid gap-4 text-sm leading-relaxed">
                  <div>
                    <dt className="mb-1 text-xs uppercase tracking-[0.2em] text-brass">Задача</dt>
                    <dd className="text-foreground/90">{project.task}</dd>
                  </div>
                  <div>
                    <dt className="mb-1 text-xs uppercase tracking-[0.2em] text-brass">
                      {project.isConcept ? 'Что есть' : 'Что сделано'}
                    </dt>
                    <dd className="text-foreground/90">{project.done}</dd>
                  </div>
                  <div>
                    <dt className="mb-1 text-xs uppercase tracking-[0.2em] text-brass">Стек</dt>
                    <dd className="text-muted-foreground">{project.stack.join(' · ')}</dd>
                  </div>
                </dl>

                <a
                  href={project.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-line mt-8 inline-flex items-center gap-1.5 self-start text-sm text-foreground hover:text-teal"
                >
                  Репозиторий на GitHub
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                  <span className="sr-only">(откроется в новой вкладке)</span>
                </a>
              </article>
            ))}
          </div>

          <a
            href="https://vaeeeeeeeerhqxh-code.github.io/disappear-focus/"
            className="reveal group mt-5 flex flex-col gap-5 rounded-sm border border-line bg-surface/70 p-6 backdrop-blur-sm transition-colors hover:border-teal/60 sm:flex-row sm:items-center md:p-8"
            style={{ '--d': 3 + PROJECTS.length * 2 } as React.CSSProperties}
          >
            <span aria-hidden="true" className="focus-thumb relative h-20 w-12 shrink-0 rounded-full border border-line" />
            <span className="flex-1">
              <span className="mb-1 block text-xs uppercase tracking-[0.2em] text-brass">Мастерская · отдельное приложение</span>
              <span className="block font-display text-3xl leading-none text-foreground">Focus</span>
              <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                Таймер фокуса с задачами и историей. Пока ты работаешь, энергия собирается в сосуд — и разряжается в конце сессии.
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm text-foreground group-hover:text-teal">
              Открыть Focus
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </span>
          </a>
        </div>
      </div>
    </section>
  )
}
