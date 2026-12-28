// AppFold tab-bar, in the style of shadcn/ui (MIT): bottom navigation for a phone app.
// It sits over the content, so put <TabBarSpacer /> at the end of the page (or
// pad the bottom yourself) or the last rows hide behind it.
//
// "floating" (the default) is a pill that hovers above the bottom edge, the
// shape every new app starts with; "bar" is the classic full-width bar.
//
// The floating pill marks the active tab with one highlight that slides
// between items rather than each item lighting up on its own, so something
// driving it frame by frame (AppShell, while a screen is swiped) can set
// --tab-position on the nav to a fractional index and the highlight follows
// the finger. Unset, it sits on the active item.
//
// The pill is iOS 26's (2026-11-11): slim (56px, each tab still 48px to tap),
// as wide as its tabs rather than the screen, sat low over the home
// indicator. The 64px full-width version read as a thick slab across the
// bottom of every app.
//
// The bars people point at as well made (a dating app's, a focus timer's, a
// pet game's) differ from the default in five ways, each an option here
// rather than a hand-rolled bar per app:
//   - icons that are pictures (`icon: <img src="art/tab-home.webp" />`):
//     quiet when inactive, full colour and a touch larger when active;
//   - a filled icon for the active tab (`activeIcon`);
//   - labels on every tab, on the active one only (it widens to icon and
//     word), or none (`labels`);
//   - an ink pill, a brand-coloured one, or glass tinted with the brand
//     instead of the card surface (`tone`);
//   - the app's one main action as a round button beside the pill (`action`);
//   - the active tab marked by a rounded square, not a pill (`highlight`).
//
// The full-width "bar" takes the same tone and tile: an edge-to-edge bar in
// ink or the brand, or a white one whose active tab sits on a tile, is what a
// game, a pet app or a chat app has where a pill would look like a toy.
//
// And a few bars are not a pill at all: "bubbles" is a row of separate round
// buttons with the word under each, for an app whose tabs are places (a map,
// a game's rooms) rather than pages.
//
// A tab may be its word alone (no `icon`), its badge a plain dot
// (`badge: true`), and a profile tab a round photo
// (`<img className="rounded-full" />`, ringed while active).
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "./utils"

type TabBarItem = {
  value: string
  label: string
  /** Omit for a word-only tab; the word then shows whatever `labels` says. */
  icon?: React.ReactNode
  /** Shown instead of `icon` while the tab is active: a filled glyph, or a brighter picture. */
  activeIcon?: React.ReactNode
  /** A count or short text in a dot, `true` for a dot alone; omit for none. */
  badge?: React.ReactNode
}

type TabBarAction = {
  /** What it does, for screen readers and the long-press tooltip: "New entry". */
  label: string
  icon: React.ReactNode
  onClick: () => void
}

type TabBarLabels = "always" | "active" | "none"
type TabBarTone = "surface" | "ink" | "primary" | "tint"
type TabBarHighlight = "pill" | "tile"
type TabBarVariant = "floating" | "bar" | "bubbles"

const tabBarVariants = cva("group/tab-bar fixed inset-x-0 bottom-0 z-40", {
  variants: {
    variant: {
      // The outer nav spans the width but lets taps through its margins, so
      // the strip beside the pill still scrolls the page.
      floating:
        "pointer-events-none flex justify-center pr-[calc(1rem+env(safe-area-inset-right))] pb-[max(calc(env(safe-area-inset-bottom)-0.625rem),0.75rem)] pl-[calc(1rem+env(safe-area-inset-left))]",
      bubbles:
        "pointer-events-none flex justify-center pr-[calc(1rem+env(safe-area-inset-right))] pb-[max(env(safe-area-inset-bottom),0.5rem)] pl-[calc(1rem+env(safe-area-inset-left))]",
      // Its surface is the tone's (BAR, below).
      bar: "pb-[env(safe-area-inset-bottom)]",
    },
  },
  defaultVariants: { variant: "floating" },
})

// The pill's surface, per tone. Ink and primary are solid on purpose: a
// translucent dark pill over a light page reads as grey, not as ink.
//
// The surface is glass, not a card: what scrolls under it shows through,
// blurred and a little more saturated, with a lit top edge and a hairline
// of white rather than a drawn border - the difference between the bars
// people call well made and one that looks like a box laid on the page.
const PILL: Record<TabBarTone, string> = {
  surface:
    "border border-white/60 bg-card/65 backdrop-blur-2xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0_rgb(255_255_255/0.7),0_12px_40px_-12px_rgb(0_0_0/0.28)] dark:border-white/10 dark:bg-popover/65 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_12px_40px_-8px_rgb(0_0_0/0.7)]",
  ink: "bg-foreground text-background shadow-[0_10px_30px_-8px_rgb(0_0_0/0.45)]",
  primary: "bg-primary text-primary-foreground shadow-[0_10px_30px_-10px_color-mix(in_oklab,var(--primary)_70%,transparent)]",
  // Glass of the brand's own colour, as a swim app's pale-blue pill: the
  // page shows through it, so it reads as part of the screen, not a sticker.
  tint: "border border-white/45 bg-[color-mix(in_oklab,var(--primary)_50%,transparent)] text-primary-foreground backdrop-blur-2xl backdrop-saturate-[1.8] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_12px_32px_-12px_color-mix(in_oklab,var(--primary)_60%,transparent)] dark:border-white/15",
}

// The full-width bar's surface, per tone: the page's glass with a hairline,
// or the tone's colour edge to edge with no line at all.
const BAR: Record<TabBarTone, string> = {
  surface: "border-t bg-background/85 backdrop-blur-xl backdrop-saturate-150",
  ink: "bg-foreground text-background",
  primary: "bg-primary text-primary-foreground",
  tint: "border-t border-white/40 bg-[color-mix(in_oklab,var(--primary)_55%,transparent)] text-primary-foreground backdrop-blur-2xl backdrop-saturate-[1.8]",
}

const tabBarListVariants = cva("flex items-stretch", {
  variants: {
    variant: {
      // As wide as its tabs, not the screen: a pill of three tabs is a small
      // object in the middle, which is most of what makes it look designed.
      floating: "pointer-events-auto relative h-14 min-w-0 shrink rounded-full p-1",
      bar: "mx-auto h-14 max-w-lg",
      // No surface: the bubbles are the bar, the page shows between them.
      bubbles: "pointer-events-auto relative min-w-0 flex-1 items-end justify-center gap-3",
    },
  },
  defaultVariants: { variant: "floating" },
})

const tabBarItemVariants = cva(
  [
    "relative flex min-w-0 flex-1 items-center justify-center gap-0.5 text-[11px] font-medium outline-none md:text-[13px] select-none focus-visible:ring-2 focus-visible:ring-ring/50",
    // A slightly finer line than lucide's 2px reads as drawn for the app at 24px.
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-6 [&_svg]:stroke-[1.75]",
    // The tone decides the colours: the card's muted ink and the brand for
    // the surface pill, and the pill's own ink, dimmed, on ink and primary.
    "text-muted-foreground data-[active=true]:text-primary",
    "group-data-[tone=ink]/tab-bar:text-background/55 group-data-[tone=ink]/tab-bar:data-[active=true]:text-background",
    "group-data-[tone=primary]/tab-bar:text-primary-foreground/65 group-data-[tone=primary]/tab-bar:data-[active=true]:text-primary-foreground",
    "group-data-[tone=tint]/tab-bar:text-primary-foreground/70 group-data-[tone=tint]/tab-bar:data-[active=true]:text-primary-foreground",
    // A picture as the icon keeps its colours whether active or not - drawn
    // art desaturated reads as mud - and says which tab is active by size:
    // a little smaller and softer at rest, itself and a touch larger active.
    "[&_img]:pointer-events-none [&_img]:size-7 [&_img]:object-contain [&_img]:scale-90 [&_img]:opacity-80 [&_img]:transition-[scale,opacity] [&_img]:duration-200",
    "data-[active=true]:[&_img]:scale-115 data-[active=true]:[&_img]:opacity-100",
    // A round photo (a profile tab) fills its circle, and says it is the
    // active tab with a ring in the tab's colour rather than by fading.
    "[&_img.rounded-full]:object-cover [&_img.rounded-full]:opacity-100 data-[active=true]:[&_img.rounded-full]:scale-100 data-[active=true]:[&_img.rounded-full]:ring-2 data-[active=true]:[&_img.rounded-full]:ring-current data-[active=true]:[&_img.rounded-full]:ring-offset-2 data-[active=true]:[&_img.rounded-full]:ring-offset-transparent",
  ],
  {
    variants: {
      variant: {
        // Press feedback has to land under a thumb (there is no hover), and
        // the highlight (one element, below) slides rather than jumps.
        // Each tab a fixed width that may shrink to fit five on a phone. The
        // active one is the page's ink on a raised chip, not the brand: the
        // colour lives in the icons and the action, the bar stays quiet.
        floating:
          // A width, not a flex-basis: a pill as wide as its content sizes
          // itself from its tabs' widths, and a shrinkable basis counts as
          // the words' width there, which crushed the tabs together.
          "w-[4.75rem] flex-[0_1_auto] rounded-full transition-[scale,color,width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.96] data-[active=true]:text-foreground",
        // The brand pulled a third of the way to the ink: a red stays red,
        // a sunny yellow (Market) becomes a gold that reads on cream - the
        // raw yellow on a light page was a word nobody could read.
        bar: "transition-colors focus-visible:bg-accent data-[active=true]:text-[color-mix(in_oklab,var(--primary)_65%,var(--foreground))]",
        // The circle is the tab's own (below); the button is the circle and
        // its word, pressed as one.
        bubbles: "flex-none flex-col gap-1 transition-[scale] duration-200 active:scale-[0.94] [&_img]:size-10 data-[active=true]:[&_img]:scale-100",
      },
      labels: {
        always: "flex-col",
        none: "flex-col",
        // The active tab widens to icon and word; the rest are icons.
        active: "flex-row gap-1.5 data-[active=true]:text-[13px]",
      },
    },
    compoundVariants: [
      // On the pill the active tab is as wide as its word; the rest are a
      // thumb's width.
      { variant: "floating", labels: "active", class: "w-14 data-[active=true]:w-auto data-[active=true]:flex-none data-[active=true]:px-4" },
    ],
    defaultVariants: { variant: "floating", labels: "always" },
  }
)

// The highlight, per tone: a raised chip on the surface, a wash of the
// pill's own ink on ink and primary.
const HIGHLIGHT: Record<TabBarTone, string> = {
  // A raised chip of the page's own colour on the glass.
  surface:
    "bg-background/90 shadow-[0_1px_2px_rgb(0_0_0/0.06),0_6px_16px_-6px_rgb(0_0_0/0.2)] dark:bg-white/12 dark:shadow-none",
  ink: "bg-background/16",
  // A lighter, clean wash of the brand, as a game's teal bar lifts its
  // active tile - its ink at 20% darkened a yellow pill to olive.
  primary: "bg-white/30 shadow-[0_1px_2px_rgb(0_0_0/0.08)]",
  tint: "bg-white/35 shadow-[0_1px_2px_rgb(0_0_0/0.06)]",
}

// A tile is the rounded square a game's or a pet app's bar puts behind the
// active tab - with an edge on the surface pill, where a wash alone is faint.
const TILE: Record<TabBarTone, string> = {
  surface: "rounded-2xl ring-1 ring-primary/35 ring-inset",
  ink: "rounded-2xl",
  primary: "rounded-2xl",
  tint: "rounded-2xl",
}

// A bubble at rest, per tone: a disc of colour on the page. The active one
// is the page's white instead (BUBBLE_ACTIVE) - a different disc, not the
// same one a little larger, which nobody could tell apart. The surface tone
// is the brand too: white discs at rest left the white one nothing to say.
const BUBBLE: Record<TabBarTone, string> = {
  surface: "bg-primary text-primary-foreground shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--primary)_70%,transparent)]",
  ink: "bg-foreground text-background shadow-[0_8px_24px_-8px_rgb(0_0_0/0.45)]",
  primary: "bg-primary text-primary-foreground shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--primary)_70%,transparent)]",
  tint: "border border-white/45 bg-[color-mix(in_oklab,var(--primary)_50%,transparent)] text-primary-foreground backdrop-blur-2xl shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--primary)_60%,transparent)]",
}

const BUBBLE_ACTIVE =
  "border-0 bg-card text-foreground shadow-[0_12px_28px_-8px_rgb(0_0_0/0.35)] dark:bg-foreground dark:text-background"

function TabBar({
  items,
  value,
  onValueChange,
  variant,
  labels = "always",
  tone = "surface",
  highlight = "pill",
  action,
  className,
  ...props
}: Omit<React.ComponentProps<"nav">, "onChange"> &
  VariantProps<typeof tabBarVariants> & {
    items: TabBarItem[]
    value: string
    onValueChange: (value: string) => void
    /** Which tabs show their word: every tab, the active one only, or none (icons alone). */
    labels?: TabBarLabels
    /** The pill, the bar or the bubbles: the card surface, ink, the brand colour, or glass tinted with it. */
    tone?: TabBarTone
    /** What marks the active tab: a pill of its own, or a rounded square. On "bar", "tile" puts a tile under it (a pill is none). */
    highlight?: TabBarHighlight
    /** The app's one main action as a round button beside the pill (or after the bubbles). Not on "bar". */
    action?: TabBarAction
  }) {
  const kind = variant ?? "floating"
  const floating = kind === "floating"
  const bubbles = kind === "bubbles"
  // Pill and bubbles both float over the page and take a tone and an action.
  const floats = floating || bubbles
  const tile = highlight === "tile" && !bubbles
  const active = items.findIndex((item) => item.value === value)
  // With equal tabs the highlight is one element that slides (and follows a
  // swipe); when the active tab is wider, it is that tab's own background.
  const sliding = floating && labels !== "active" && active >= 0
  return (
    <nav
      data-slot="tab-bar"
      data-variant={kind}
      data-tone={tone}
      className={cn(tabBarVariants({ variant }), kind === "bar" && BAR[tone], className)}
      {...props}
    >
      <div className={cn(floats && "flex w-full max-w-md justify-center gap-2", floating && "items-stretch", bubbles && "items-end")}>
        <div className={cn(tabBarListVariants({ variant }), floating && PILL[tone], floating && tile && "rounded-[1.75rem]")}>
          {sliding && (
            <span
              aria-hidden
              data-slot="tab-bar-indicator"
              className={cn(
                "absolute inset-y-1 left-1 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-data-[tracking=true]/tab-bar:transition-none motion-reduce:transition-none",
                HIGHLIGHT[tone],
                tile ? TILE[tone] : "rounded-full"
              )}
              style={{
                width: `calc((100% - 0.5rem) / ${items.length})`,
                transform: `translateX(calc(var(--tab-position, ${active}) * 100%))`,
              }}
            />
          )}
          {items.map((item) => {
            const current = item.value === value
            const icon = current && item.activeIcon ? item.activeIcon : item.icon
            // A word-only tab always shows its word: it has nothing else.
            const word = !icon || labels === "always" || (labels === "active" && current) || bubbles
            const hasBadge = item.badge != null && item.badge !== false
            const dot = item.badge === true
            // With the word beside the icon, a count on the icon's corner lands
            // on the word's first letters - it follows the word instead. A tab
            // with no icon has no corner, so its badge follows the word too.
            const besideWord = (word && labels === "active" && !bubbles) || !icon
            const badge = hasBadge && (
              <span
                className={cn(
                  "flex items-center justify-center rounded-full",
                  dot
                    ? "size-2.5 ring-2 ring-card group-data-[variant=bar]/tab-bar:ring-background group-data-[tone=ink]/tab-bar:ring-foreground group-data-[tone=primary]/tab-bar:ring-primary group-data-[tone=tint]/tab-bar:ring-transparent"
                    : "h-4 min-w-4 px-1 text-[10px] leading-none font-semibold tabular-nums",
                  // On a bubble, on the disc's rim rather than its square's corner,
                  // which is in the air beside the circle.
                  !besideWord && bubbles && (dot ? "absolute top-1.5 right-1.5" : "absolute top-0.5 right-0.5"),
                  !besideWord && !bubbles && (dot ? "absolute -top-0.5 -right-0.5" : "absolute -top-1 left-[calc(100%-6px)]"),
                  // A dot is a warning colour: "something new here", not a count of the brand's.
                  dot
                    ? "bg-destructive group-data-[tone=primary]/tab-bar:bg-primary-foreground"
                    : tone === "primary" ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground",
                  // A bubble at rest is a disc of colour, which a brand or red
                  // badge vanishes into: there it is the page's white.
                  bubbles && !current && "bg-card text-foreground ring-0 shadow-[0_1px_3px_rgb(0_0_0/0.25)] dark:bg-foreground dark:text-background"
                )}
              >
                {dot ? <span className="sr-only">new</span> : item.badge}
              </span>
            )
            return (
              <button
                key={item.value}
                type="button"
                data-slot="tab-bar-item"
                data-active={current}
                aria-current={current ? "page" : undefined}
                aria-label={word ? undefined : item.label}
                onClick={() => onValueChange(item.value)}
                className={cn(
                  tabBarItemVariants({ variant: kind, labels: bubbles ? "always" : labels }),
                  floating && labels === "active" && current && HIGHLIGHT[tone],
                  floating && labels === "active" && current && tile && TILE[tone],
                  // The full bar's tile is the tab's own, inset from the edges.
                  kind === "bar" && tile && "mx-0.5 my-1 rounded-2xl",
                  kind === "bar" && tile && current && HIGHLIGHT[tone],
                  kind === "bar" && tile && current && TILE[tone],
                  // Words alone read at a word's size, not a caption's.
                  !icon && !bubbles && "text-[15px]"
                )}
              >
                {bubbles ? (
                  <span
                    className={cn(
                      "relative flex size-16 items-center justify-center rounded-full transition-[scale,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] [&_svg:not([class*='size-'])]:size-7",
                      // The active bubble is white (light) and larger: no ring, which
                      // on a disc of the page's colour read as a warning.
                      current ? cn(BUBBLE_ACTIVE, "scale-110") : cn(BUBBLE[tone], "scale-95")
                    )}
                  >
                    {icon}
                    {badge}
                  </span>
                ) : (
                  icon && (
                    <span className="relative">
                      {icon}
                      {!besideWord && badge}
                    </span>
                  )
                )}
                {word && (
                  // A bubble's word sits on the page, not on its disc: the page's ink.
                  <span className={cn("truncate", bubbles && (current ? "font-semibold text-foreground" : "text-foreground/65"))}>
                    {item.label}
                  </span>
                )}
                {!bubbles && besideWord && badge}
              </button>
            )
          })}
        </div>
        {floats && action && (
          <button
            type="button"
            data-slot="tab-bar-action"
            aria-label={action.label}
            title={action.label}
            onClick={action.onClick}
            className={cn(
              // As tall as the pill beside it; level with the bubbles' circles,
              // above their words.
              "pointer-events-auto flex size-14 shrink-0 items-center justify-center rounded-full",
              bubbles && "mb-5 size-16",
              " transition-[scale] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.94] [&_svg:not([class*='size-'])]:size-6",
              // Beside a surface pill it is the brand; beside ink or primary,
              // the same pill as the tabs so the pair reads as one bar.
              tone === "surface" ? "bg-primary text-primary-foreground shadow-[0_8px_24px_-8px_color-mix(in_oklab,var(--primary)_65%,transparent)]" : PILL[tone]
            )}
          >
            {action.icon}
          </button>
        )}
      </div>
    </nav>
  )
}

/** The room the bar takes at the bottom of the page: pass the same variant as the bar. */
function TabBarSpacer({
  variant,
  className,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof tabBarVariants>) {
  return (
    <div
      aria-hidden
      data-slot="tab-bar-spacer"
      className={cn(
        "shrink-0",
        variant === "bar"
          ? "h-[calc(3.5rem+env(safe-area-inset-bottom))]"
          : variant === "bubbles"
            ? "h-[calc(6.5rem+max(env(safe-area-inset-bottom),0.5rem))]"
            : "h-[calc(4.5rem+max(calc(env(safe-area-inset-bottom)-0.625rem),0.75rem))]",
        className
      )}
      {...props}
    />
  )
}

export {
  TabBar,
  TabBarSpacer,
  type TabBarItem,
  type TabBarAction,
  type TabBarLabels,
  type TabBarTone,
  type TabBarHighlight,
  type TabBarVariant,
}
