import { ArrowUpRight, Phone } from 'lucide-react'
import { CONTACTS, PHONE } from '@/lib/content'
import { Words } from './section-heading'
import { CopyPhone } from './copy-phone'

const rowClass =
  'group flex items-baseline justify-between gap-4 border-t border-line py-5 transition-colors hover:text-teal md:py-6'

export function Contact() {
  return (
    <section id="contact" data-reveal className="relative z-10 flex min-h-svh flex-col px-5 pt-28 md:px-10 md:pt-40">
      <div className="mx-auto w-full max-w-4xl flex-1">
        <p className="reveal mb-4 text-center font-display text-2xl text-teal" aria-hidden="true">
          VI
        </p>
        <h2 className="mb-14 text-center font-display text-7xl font-medium leading-[0.9] tracking-tight text-foreground md:text-[10rem]">
          <Words text="Связь" start={1} />
        </h2>

        <ul className="border-b border-line">
          {CONTACTS.map((contact, i) => (
            <li key={contact.label} className="reveal" style={{ '--d': 3 + i } as React.CSSProperties}>
              <a href={contact.href} target="_blank" rel="noopener noreferrer" className={rowClass}>
                <span className="font-display text-4xl leading-none md:text-6xl">{contact.label}</span>
                <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground group-hover:text-teal">
                  <span className="truncate">{contact.handle}</span>
                  <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                  <span className="sr-only">(откроется в новой вкладке)</span>
                </span>
              </a>
            </li>
          ))}
          <li className="reveal flex items-center gap-3 border-t border-line" style={{ '--d': 6 } as React.CSSProperties}>
            <a href={PHONE.href} className="group flex flex-1 items-baseline justify-between gap-4 py-5 transition-colors hover:text-teal md:py-6">
              <span className="font-display text-4xl leading-none md:text-6xl">Телефон</span>
              <span className="flex items-center gap-2 text-sm text-muted-foreground group-hover:text-teal">
                <span className="whitespace-nowrap">{PHONE.display}</span>
                <Phone className="size-4 shrink-0" aria-hidden="true" />
              </span>
            </a>
            <CopyPhone value={PHONE.display} />
          </li>
        </ul>
      </div>

      <footer className="mx-auto mt-24 flex w-full max-w-[90rem] items-center justify-between border-t border-line py-6 text-xs text-muted-foreground">
        <span>© 2026 disappear</span>
        <a href="#top" className="link-line hover:text-foreground">
          Наверх
        </a>
      </footer>
    </section>
  )
}
