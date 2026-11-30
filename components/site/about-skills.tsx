import { ArrowUpRight } from 'lucide-react'
import { SKILL_GROUPS } from '@/lib/content'
import { SectionHeading } from './section-heading'

export function About() {
  return (
    <section id="about" data-reveal className="relative z-10 px-5 py-28 md:px-10 md:py-44">
      <div className="mx-auto grid max-w-[90rem] md:grid-cols-12">
        <div className="md:col-span-7 md:col-start-6">
          <SectionHeading numeral="II" title="Обо мне" />
          <div className="max-w-3xl space-y-8">
            <p
              className="reveal text-pretty font-display text-3xl leading-[1.2] text-foreground md:text-[2.6rem]"
              style={{ '--d': 4 } as React.CSSProperties}
            >
              Я Нурдаулет, в сети — <span className="text-teal">disappear</span>. Учусь в университете, пишу код и
              занимаюсь собственными проектами. Мне интересны мобильные приложения и технологии, которые помогают
              превращать идеи в работающие вещи.
            </p>
            <p
              className="reveal text-pretty text-lg leading-relaxed text-muted-foreground md:text-xl"
              style={{ '--d': 7 } as React.CSSProperties}
            >
              За пределами кода — игры, музыка, спорт и аниме. Этот сайт — небольшое пространство, где собраны мои
              работы, интересы и немного меня самого.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Skills() {
  return (
    <section id="skills" data-reveal className="relative z-10 px-5 py-28 md:px-10 md:py-44">
      <div className="mx-auto max-w-[90rem]">
        <div className="max-w-4xl">
          <SectionHeading numeral="III" title="Навыки" />
          <ul className="border-b border-line">
            {SKILL_GROUPS.map((group, i) => (
              <li
                key={group.title}
                className="reveal grid gap-3 border-t border-line py-7 md:grid-cols-[13rem_1fr] md:gap-8 md:py-9"
                style={{ '--d': 3 + i * 2 } as React.CSSProperties}
              >
                <h3 className="pt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground md:pt-4">{group.title}</h3>
                <div>
                  <p className="flex flex-wrap gap-x-6 gap-y-1 font-display text-4xl leading-tight text-foreground md:text-6xl">
                    {group.items.map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </p>
                  {'project' in group && group.project && (
                    <a
                      href={group.project.href}
                      className="link-line mt-3 inline-flex items-center gap-1.5 text-sm text-teal"
                    >
                      Использую в проекте {group.project.name}
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
