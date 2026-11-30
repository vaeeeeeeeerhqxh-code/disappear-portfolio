export function Words({ text, start = 0 }: { text: string; start?: number }) {
  return (
    <>
      {text.split(' ').map((word, i) => (
        <span key={`${word}-${i}`}>
          <span className="word" style={{ '--d': start + i } as React.CSSProperties}>
            <span>{word}</span>
          </span>{' '}
        </span>
      ))}
    </>
  )
}

export function SectionHeading({ numeral, title }: { numeral: string; title: string }) {
  return (
    <header className="mb-10 flex items-start gap-4 md:mb-14 md:gap-6">
      <span className="reveal mt-2 font-display text-lg text-teal md:mt-4 md:text-2xl" aria-hidden="true">
        {numeral}
      </span>
      <h2 className="font-display text-5xl font-medium leading-[0.95] tracking-tight text-balance text-foreground md:text-7xl lg:text-8xl">
        <Words text={title} start={1} />
      </h2>
    </header>
  )
}
