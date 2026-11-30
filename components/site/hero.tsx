import { ArrowDown } from 'lucide-react'

const NAME = 'disappear'.split('')

export function Hero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="pointer-events-none relative z-10 flex min-h-svh flex-col justify-end px-5 pt-24 pb-10 md:justify-center md:px-10 md:pb-16"
    >
      <div className="pointer-events-auto mx-auto w-full max-w-[90rem]">
        <p className="hero-intro mb-3 text-xs uppercase tracking-[0.3em] text-brass md:mb-5" style={{ '--d': 0 } as React.CSSProperties}>
          Студент · разработчик
        </p>

        <h1
          id="hero-title"
          className="font-display text-[23vw] font-medium leading-[0.82] tracking-[-0.03em] text-foreground md:text-[clamp(7rem,13vw,13rem)]"
        >
          <span className="sr-only">disappear</span>
          <span aria-hidden="true">
            {NAME.map((letter, i) => (
              <span key={i} className="hero-letter" style={{ '--i': i } as React.CSSProperties}>
                {letter}
              </span>
            ))}
          </span>
        </h1>

        <p
          className="hero-echo -mt-2 h-8 font-display text-2xl italic text-teal md:-mt-4 md:text-3xl"
          aria-hidden="true"
        >
          …и вернуться.
        </p>

        <p
          className="hero-intro mt-2 max-w-md text-pretty text-base leading-relaxed text-foreground/85 md:mt-4 md:text-lg"
          style={{ '--d': 1 } as React.CSSProperties}
        >
          Студент-разработчик. Здесь — коротко обо мне: чему учусь, на чём пишу и что люблю вне кода.
        </p>

        <div className="hero-intro mt-8 flex items-center gap-6 md:mt-10" style={{ '--d': 2 } as React.CSSProperties}>
          <a
            href="#about"
            className="group inline-flex h-12 items-center gap-3 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-colors hover:bg-teal"
          >
            Познакомиться
            <ArrowDown className="size-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
          </a>
          <p className="hidden text-xs leading-relaxed text-muted-foreground lg:block">
            Прокрутка ведёт стрелку
            <br />
            по шести делениям — разделам сайта.
          </p>
        </div>
      </div>
    </section>
  )
}
