// AppFold list, in the style of shadcn/ui (MIT): edited for this app: each row is its own parchment card with an ink outline.
// A row with onClick is a button, with href a link, otherwise plain.
import * as React from "react"
import { ChevronRightIcon } from "lucide-react"

import { cn } from "./utils"

function List({
  header,
  footer,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  header?: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <section data-slot="list" className={cn("flex flex-col gap-1.5", className)} {...props}>
      {header && (
        <h3 className="px-4 text-[13px] font-medium text-muted-foreground">
          {header}
        </h3>
      )}
      <div
        role="list"
        className="flex flex-col gap-2"
      >
        {children}
      </div>
      {footer && <p className="px-4 text-xs text-muted-foreground">{footer}</p>}
    </section>
  )
}

const rowClass =
  "rough flex min-h-12 w-full items-center gap-3 overflow-hidden border-2 bg-card px-4 py-2.5 text-card-foreground text-left text-base outline-none [&_svg]:pointer-events-none [&_svg]:shrink-0"
const interactiveClass =
  "transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring active:bg-muted"

function ListItem({
  leading,
  title,
  description,
  trailing,
  chevron,
  onClick,
  href,
  destructive,
  className,
  children,
}: {
  leading?: React.ReactNode
  title?: React.ReactNode
  description?: React.ReactNode
  trailing?: React.ReactNode
  /** Show a disclosure chevron; on by default for rows that navigate. */
  chevron?: boolean
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  href?: string
  destructive?: boolean
  className?: string
  children?: React.ReactNode
}) {
  const showChevron = chevron ?? Boolean(onClick || href)
  const body = (
    <>
      {leading && (
        <span className="flex shrink-0 items-center justify-center text-muted-foreground [&_svg:not([class*='size-'])]:size-5">
          {leading}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col justify-center py-2">
        {title && (
          <span className={cn("truncate leading-snug", destructive && "text-destructive")}>
            {title}
          </span>
        )}
        {description && (
          <span className="line-clamp-2 text-sm text-muted-foreground">{description}</span>
        )}
        {children}
      </span>
      {trailing && (
        <span className="flex shrink-0 items-center gap-2 text-muted-foreground">{trailing}</span>
      )}
      {showChevron && <ChevronRightIcon className="-mr-1 size-5 text-muted-foreground/60" />}
    </>
  )
  if (href)
    return (
      <a role="listitem" data-slot="list-item" href={href} className={cn(rowClass, interactiveClass, className)}>
        {body}
      </a>
    )
  if (onClick)
    return (
      <div role="listitem" data-slot="list-item">
        <button type="button" onClick={onClick} className={cn(rowClass, interactiveClass, className)}>
          {body}
        </button>
      </div>
    )
  return (
    <div role="listitem" data-slot="list-item" className={cn(rowClass, className)}>
      {body}
    </div>
  )
}

export { List, ListItem }
