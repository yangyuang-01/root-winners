// AppFold app-shell: the frame an app runs in, so it behaves like an app and
// not like a web page. The tab screens side by side, swiped between, each
// scrolling on its own and opening straight on its content; the floating tab
// bar, its highlight following the swipe; and pushed screens (an item's
// detail) that slide in over the rest with a back button and their title.
//
// No top bar over the tab screens and no drawer (removed 2026-10-12): the
// bar only repeated the tab bar's label, a band of chrome on every screen,
// and the drawer listed the same screens as the tab bar.
//
// A wide window (a tablet, a computer) has the same tab bar as a phone, the
// app's one look at every width; its content gets a real column with more
// air (AppShellContent). A sidebar there was tried (2026-11-11) and dropped
// (2026-11-13): it could not carry the tab bar's look.
//
// A pushed screen on a phone slides in as a page; in a wide window (768px
// and up, Tailwind's md) it opens as a pop-up over the screen instead
// (2026-12-17), the list still there behind it - a computer's whole window
// swapped for one item's detail, with a back button, read as a website of
// pages. A pop-up that pushes again shows the next screen inside the same
// pop-up, with a back arrow; they never pile up. `full: true` keeps a page
// at every width, for what needs the room (a map, a long editor).
//
// A swipe tells the app which screen it landed on once, when it settles. It
// used to tell it at the halfway mark, and the app re-rendering every screen
// (and saving the tab) under the finger is what made the swipe stutter; the
// tab bar's highlight follows the finger on its own, straight on the DOM.
//
// The looks live here and in the kit pieces it is built from (Button,
// TabBar), so restyling the theme or those components restyles the frame
// too. The keyboard handling is app-shell-keyboard.ts - mechanics, measured
// on a phone, not to be changed for looks. The document itself never scrolls
// (app-shell.css): a scrolling document is what made apps feel like pages on
// iOS, the status bar strip scrolling away and the tab bar riding up on the
// keyboard.
import * as React from "react"
import { ChevronLeft, X } from "lucide-react"

import { useKeyboardViewport } from "./app-shell-keyboard"
import { Button } from "./button"
import { TabBar, type TabBarAction } from "./tab-bar"
import { cn } from "./utils"

type AppShellScreen = {
  value: string
  label: string
  /** Omit for a word-only tab. */
  icon?: React.ReactNode
  /** The tab's icon while it is the active one: a filled glyph, a brighter picture. */
  activeIcon?: React.ReactNode
  content: React.ReactNode
  /** A count or short text on its tab, `true` for a dot alone; omit for none. */
  badge?: React.ReactNode
}

type PushedScreen = {
  title: string
  content: React.ReactNode
  /** Buttons at the right of the pushed screen's bar. */
  actions?: React.ReactNode
  /** A whole page at every width. Without it a wide window shows the screen as a pop-up. */
  full?: boolean
}

type AppShellApi = {
  /** An item's detail, an editor: a page sliding in on a phone, a pop-up in a wide window. */
  push: (screen: PushedScreen) => void
  /** Back one pushed screen. */
  pop: () => void
  /** Go to a tab screen, closing any pushed ones. */
  select: (value: string) => void
}

const AppShellContext = React.createContext<AppShellApi | null>(null)

/** push/pop/select, from any component inside the shell. */
function useAppShell(): AppShellApi {
  const api = React.useContext(AppShellContext)
  if (!api) throw new Error("useAppShell() is only available inside <AppShell>")
  return api
}

// iOS's own curve for a push and a sheet.
const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]"

type Stacked = PushedScreen & { key: number; leaving?: boolean }

/** A wide window (md, 768px and up): pushed screens open as pop-ups there. */
function useWide(): boolean {
  const query = "(min-width: 768px)"
  return React.useSyncExternalStore(
    (on) => {
      const m = window.matchMedia(query)
      m.addEventListener("change", on)
      return () => m.removeEventListener("change", on)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
}

/** Whether the pager scrolls sideways - not before it has a width (the first frame, a hidden view). */
function paged(pager: HTMLElement) {
  return pager.clientWidth > 0 && pager.scrollWidth > pager.clientWidth + 1
}

/** An attribute written only when it changes, so an unchanged one restyles nothing. */
function setData(el: HTMLElement | null | undefined, key: string, value: string) {
  if (el && el.dataset[key] !== value) el.dataset[key] = value
}

function AppShell({
  screens,
  value,
  onValueChange,
  tabBar: bar,
}: {
  screens: AppShellScreen[]
  value: string
  onValueChange: (value: string) => void
  /** How the tab bar looks (tab-bar.tsx): pill, bar or bubbles, which labels show, its tone, the active tab's mark, a main action beside it. */
  tabBar?: { variant?: "floating" | "bar" | "bubbles"; labels?: "always" | "active" | "none"; tone?: "surface" | "ink" | "primary" | "tint"; highlight?: "pill" | "tile"; action?: TabBarAction }
}) {
  const keyboard = useKeyboardViewport()
  const wide = useWide()
  const index = Math.max(0, screens.findIndex((s) => s.value === value))
  const [stack, setStack] = React.useState<Stacked[]>([])
  const shown = stack.filter((s) => !s.leaving)
  const top = shown[shown.length - 1]

  const statusRef = React.useRef<HTMLDivElement>(null)
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const pagerRef = React.useRef<HTMLDivElement>(null)
  const tabBarRef = React.useRef<HTMLElement>(null)
  // The page the shell is on, as far as it has told the app; whether a tap's
  // own scroll is under way (the tab bar's highlight then glides by itself
  // rather than following the pager); and the screens worth keeping mounted.
  const at = React.useRef(index)
  const tapping = React.useRef(false)
  const settleTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const edgeFrame = React.useRef(0)
  const visited = React.useRef(new Set<number>())
  visited.current.add(index)
  const seq = React.useRef(0)

  // Whatever is in front decides the edges: a tab screen scrolled off its top
  // gets a strip behind the status bar, so rows never run under the clock; a
  // pushed screen's bar gets its hairline, the way iOS draws its edge. Once a
  // frame at most, and only writing what changed: it runs on every scroll
  // event of every screen, and a query plus an attribute write per event is
  // work on the frame a phone is trying to scroll.
  const syncEdge = React.useCallback(() => {
    if (edgeFrame.current) return
    edgeFrame.current = requestAnimationFrame(() => {
      edgeFrame.current = 0
      const pushed = bodyRef.current?.querySelectorAll<HTMLElement>("[data-slot=app-shell-pushed]:not([data-leaving])")
      const front = pushed?.length ? pushed[pushed.length - 1] : undefined
      if (front) {
        const bar = front.querySelector<HTMLElement>("[data-slot=app-shell-pushed-bar]")
        setData(bar, "edge", String(front.scrollTop > 0))
      }
      const page = pagerRef.current?.children[at.current] as HTMLElement | undefined
      setData(statusRef.current, "edge", String(!front && !!page && page.scrollTop > 0))
    })
  }, [])
  React.useEffect(() => () => cancelAnimationFrame(edgeFrame.current), [])

  // Opening on a remembered tab lands there before the first paint.
  React.useLayoutEffect(() => {
    const pager = pagerRef.current
    if (pager) pager.scrollLeft = index * pager.clientWidth
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A change that did not come from a swipe (a tab, select()) slides the
  // pager there. A tab further than the next one starts from the page beside
  // it, so every tap is the same one-page slide and never a scroll through
  // the screens between (unmounted ones are blank). In a wide window the
  // screens are stacked and there is nothing to scroll.
  React.useEffect(() => {
    const pager = pagerRef.current
    if (pager && paged(pager) && Math.round(pager.scrollLeft / pager.clientWidth) !== index) {
      const w = pager.clientWidth
      const from = Math.round(pager.scrollLeft / w)
      tapping.current = true
      if (Math.abs(from - index) > 1) pager.scrollLeft = (index + Math.sign(from - index)) * w
      pager.scrollTo({ left: index * w, behavior: "smooth" })
    }
    at.current = index
    syncEdge()
  }, [index, syncEdge])

  React.useEffect(syncEdge, [stack, syncEdge])

  // A rotation, or a resized window, changes
  // the page width under the pager: put it back on the screen it was on.
  React.useEffect(() => {
    const pager = pagerRef.current
    if (!pager || typeof ResizeObserver === "undefined") return
    let width = pager.clientWidth
    const ro = new ResizeObserver(() => {
      if (pager.clientWidth === width) return
      width = pager.clientWidth
      if (paged(pager)) pager.scrollLeft = at.current * width
    })
    ro.observe(pager)
    return () => ro.disconnect()
  }, [])

  // The end of a swipe: the pager has come to rest on a page. Only then is
  // the app told, so nothing re-renders and no screen mounts under the
  // finger - which is what made the swipe stutter. While the finger is still
  // down between two pages it has not ended, whatever the pause.
  const settle = React.useCallback(() => {
    const pager = pagerRef.current
    if (!pager || !paged(pager)) return
    const position = pager.scrollLeft / pager.clientWidth
    const page = Math.round(position)
    if (Math.abs(position - page) > 0.01) return
    // A tap's slide starts from the page beside its tab: resting there is
    // the start of it, not a choice.
    if (tapping.current && page !== at.current) return
    tapping.current = false
    const bar = tabBarRef.current
    if (bar) {
      bar.style.removeProperty("--tab-position")
      delete bar.dataset.tracking
    }
    if (page !== at.current && screens[page]) {
      at.current = page
      onValueChange(screens[page].value)
      syncEdge()
    }
  }, [screens, onValueChange, syncEdge])

  React.useEffect(() => {
    const pager = pagerRef.current
    if (!pager || !("onscrollend" in window)) return
    pager.addEventListener("scrollend", settle)
    return () => pager.removeEventListener("scrollend", settle)
  }, [settle])

  const onPagerScroll = () => {
    const pager = pagerRef.current
    if (!pager || !paged(pager)) return
    const position = pager.scrollLeft / pager.clientWidth
    const bar = tabBarRef.current
    // The highlight follows the finger, and the label under it lights up as
    // it passes - straight on the DOM, so a swipe costs React nothing. A
    // tap's slide leaves both to the tab bar's own transition.
    if (bar && !tapping.current) {
      bar.style.setProperty("--tab-position", String(position))
      bar.dataset.tracking = "true"
      const near = Math.round(position)
      bar.querySelectorAll<HTMLElement>("[data-slot=tab-bar-item]").forEach((item, i) => setData(item, "active", String(i === near)))
    }
    // Not every engine sends scrollend; a pause in scroll events is the end.
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(settle, 120)
  }

  const api = React.useMemo<AppShellApi>(
    () => ({
      push: (screen) => setStack((s) => [...s.filter((v) => !v.leaving), { ...screen, key: ++seq.current }]),
      pop: () =>
        setStack((s) => {
          let i = s.length - 1
          while (i >= 0 && s[i].leaving) i--
          if (i < 0) return s
          // With reduced motion there is no slide-out to wait for.
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return s.filter((_, j) => j !== i)
          return s.map((v, j) => (j === i ? { ...v, leaving: true } : v))
        }),
      select: (next) => {
        setStack([])
        onValueChange(next)
      },
    }),
    [onValueChange]
  )
  const popup = (screen: Stacked) => wide && !screen.full
  // Closing a pop-up closes all of it: every pop-up screen on top of the
  // last page, not one step back.
  const closePopup = React.useCallback(() => {
    setStack((s) => {
      let from = s.length
      while (from > 0 && !s[from - 1].full) from--
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return s.slice(0, from)
      return s.map((v, j) => (j >= from ? { ...v, leaving: true } : v))
    })
  }, [])
  const popupOpen = !!top && popup(top)
  React.useEffect(() => {
    if (!popupOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePopup()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [popupOpen, closePopup])

  const current = screens[index]
  const covered = shown.length > 0
  // Only a page slides the screens aside; a pop-up leaves them where they are.
  const paged_ = shown.some((s) => !popup(s))
  // One screen has nothing to switch between: no tab bar.
  const nav = screens.length > 1

  return (
    <AppShellContext.Provider value={api}>
      <div
        data-slot="app-shell"
        data-nav={nav || undefined}
        className="fixed inset-x-0 top-[var(--app-top,0px)] h-[var(--app-height,100dvh)] overflow-hidden bg-background"
      >
        <div ref={bodyRef} className="relative h-full" onScrollCapture={syncEdge}>
          {/* The tab screens and their bar, nudged aside while a pushed
              screen covers them, the way iOS parallaxes a push. */}
          <div
            inert={covered || undefined}
            className={cn(
              "absolute inset-0 transition-transform duration-300",
              EASE,
              paged_ && "-translate-x-1/4"
            )}
          >
            {/* The screens sit side by side and swipe, at every width. */}
            <div
              ref={pagerRef}
              data-slot="app-shell-pager"
              onScroll={onPagerScroll}
              onPointerDown={() => (tapping.current = false)}
              className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {screens.map((screen, i) => (
                <section
                  key={screen.value}
                  data-slot="app-shell-page"
                  aria-label={screen.label}
                  inert={i !== index || undefined}
                  className={cn(
                    "h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain scroll-pt-[var(--app-shell-top)]"
                  )}
                >
                  <AppShellContent top="screen" bottom={!nav ? "edge" : bar?.variant === "bubbles" ? "bubbles" : "tab-bar"}>
                    {/* Mounted once seen, and next to the current one so a
                        swipe shows it coming; kept, so each screen keeps its
                        scroll and its half-typed text. */}
                    {visited.current.has(i) || Math.abs(i - index) <= 1 ? screen.content : null}
                  </AppShellContent>
                </section>
              ))}
            </div>

            {nav && (
              <TabBar
                ref={tabBarRef}
                items={screens}
                value={current.value}
                onValueChange={api.select}
                variant={bar?.variant}
                labels={bar?.labels}
                tone={bar?.tone}
                highlight={bar?.highlight}
                action={bar?.action}
                className={cn(
                  "absolute transition-[translate,opacity,visibility] ease-out",
                  // Gone at once when a field takes focus (the keyboard is
                  // about to cover it), back after the keyboard has left.
                  keyboard ? "invisible translate-y-6 opacity-0 duration-0" : "delay-100 duration-200"
                )}
              />
            )}
          </div>

          {/* Behind the status bar, once a screen has scrolled under it. */}
          <div
            ref={statusRef}
            aria-hidden
            data-slot="app-shell-status"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[env(safe-area-inset-top)] bg-background/85 opacity-0 backdrop-blur-xl transition-opacity duration-200 data-[edge=true]:opacity-100"
          />

          {/* Behind a pop-up: the screen dimmed, a click on it closes. At
              the tab bar's layer (z-40), after it: with no page sliding the
              screens aside they make no layer of their own, and the bar
              stayed bright over the dimming. */}
          {wide && stack.some((s) => !s.full) && (
            <div
              aria-hidden
              data-slot="app-shell-popup-overlay"
              data-leaving={!popupOpen || undefined}
              onClick={closePopup}
              className={cn(
                "absolute inset-0 z-40 bg-black/30 duration-200 motion-reduce:animate-none",
                popupOpen ? "animate-in fade-in-0" : "animate-out fade-out-0 [animation-fill-mode:forwards]"
              )}
            />
          )}

          {stack.map((screen) =>
            popup(screen) ? (
              <div
                key={screen.key}
                role="dialog"
                aria-modal="true"
                aria-label={screen.title}
                data-slot="app-shell-pushed"
                data-popup
                data-leaving={screen.leaving || undefined}
                inert={screen.leaving || screen !== top || undefined}
                // Under the one in front, a pop-up's earlier screen is out of
                // sight, not stacked below it: one pop-up, its content changing.
                hidden={!screen.leaving && screen !== top ? true : undefined}
                onAnimationEnd={() => {
                  if (screen.leaving) setStack((s) => s.filter((v) => v.key !== screen.key))
                }}
                className={cn(
                  "absolute top-1/2 left-1/2 z-40 max-h-[min(85%,48rem)] w-[min(36rem,calc(100%-4rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-y-contain rounded-2xl border bg-background shadow-2xl duration-200 motion-reduce:animate-none",
                  "[scrollbar-width:thin]",
                  screen.leaving
                    ? "animate-out fade-out-0 zoom-out-95 [animation-fill-mode:forwards]"
                    : "animate-in fade-in-0 zoom-in-95"
                )}
              >
                <AppShellPopupBar
                  title={screen.title}
                  actions={screen.actions}
                  // Back only to an earlier screen of the same pop-up.
                  onBack={(() => {
                    const i = shown.indexOf(screen)
                    return i > 0 && popup(shown[i - 1]) ? api.pop : undefined
                  })()}
                  onClose={closePopup}
                />
                <div className="px-6 pt-2 pb-6">{screen.content}</div>
              </div>
            ) : (
            <div
              key={screen.key}
              data-slot="app-shell-pushed"
              data-leaving={screen.leaving || undefined}
              inert={screen.leaving || screen !== top || undefined}
              onAnimationEnd={() => {
                if (screen.leaving) setStack((s) => s.filter((v) => v.key !== screen.key))
              }}
              className={cn(
                "absolute inset-0 z-30 overflow-y-auto overscroll-y-contain bg-background shadow-[-8px_0_24px_-12px_rgb(0_0_0/0.25)] duration-300 motion-reduce:animate-none",
                // No scroll bar: on an iPhone a pushed screen's was drawn
                // about a quarter of the way across, over its content, not at
                // its edge (seen 2026-12-16 in the AppFold app).
                "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                "scroll-pt-[var(--app-shell-pushed-top)]",
                EASE,
                screen.leaving ? "animate-out slide-out-to-right [animation-fill-mode:forwards]" : "animate-in slide-in-from-right"
              )}
            >
              <AppShellPushedBar title={screen.title} actions={screen.actions} onBack={api.pop} />
              <AppShellContent top="bar" bottom="edge">
                {screen.content}
              </AppShellContent>
            </div>
            )
          )}
        </div>
      </div>
    </AppShellContext.Provider>
  )
}

/**
 * A pushed screen's back button and title, level with the shell's round menu
 * button, which sits in this bar's trailing corner: as tall as the band the
 * button takes, and its width left free. Sticky inside the pushed screen, so
 * the screen stays the one scroller the keyboard and the preview look for.
 */
function AppShellPushedBar({
  title,
  actions,
  onBack,
}: {
  title: string
  actions?: React.ReactNode
  onBack: () => void
}) {
  return (
    <header
      data-slot="app-shell-pushed-bar"
      className="sticky top-0 z-10 border-b border-transparent bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors duration-200 data-[edge=true]:border-border"
    >
      {/* The sides as the top: the bar's ground runs under a sideways
          phone's island, its buttons stay clear of it. */}
      <div className="flex h-[calc(var(--app-shell-pushed-top)-env(safe-area-inset-top))] items-center gap-1 pr-[max(calc(0.75rem+env(safe-area-inset-right)),var(--appfold-menu-inset-right,0px))] pl-[calc(0.5rem+var(--app-shell-inset-left))]">
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label="Back"
          onClick={onBack}
          className="rounded-full [&_svg:not([class*='size-'])]:size-[22px]"
        >
          <ChevronLeft />
        </Button>
        <h1 className="min-w-0 flex-1 truncate px-1 text-[17px] font-semibold tracking-tight">{title}</h1>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
    </header>
  )
}

/**
 * A pop-up's bar: back to the pop-up's earlier screen when there is one, its
 * title, its actions and a close button. Sticky, so it stays as the pop-up
 * scrolls; no safe areas or menu-button room, being in the middle of a window.
 */
function AppShellPopupBar({
  title,
  actions,
  onBack,
  onClose,
}: {
  title: string
  actions?: React.ReactNode
  onBack?: () => void
  onClose: () => void
}) {
  return (
    <header
      data-slot="app-shell-pushed-bar"
      className="sticky top-0 z-10 flex h-14 items-center gap-1 border-b border-transparent bg-background/90 px-3 backdrop-blur-xl transition-colors duration-200 data-[edge=true]:border-border"
    >
      {onBack && (
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack} className="rounded-full">
          <ChevronLeft />
        </Button>
      )}
      <h1 className={cn("min-w-0 flex-1 truncate text-[17px] font-semibold tracking-tight", onBack ? "px-1" : "px-3")}>{title}</h1>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose} className="rounded-full">
        <X />
      </Button>
    </header>
  )
}

/**
 * A screen's padding. On a tab screen the top clears the notch and the
 * shell's round menu button (--app-shell-top, app-shell.css); under a pushed
 * screen's bar, a little room. The sides count the safe area too - nothing
 * upright, the island's 59 on a phone held sideways. At the end, room to
 * scroll the last row clear of the tab bar (or the home indicator). Centred
 * in max-w-screen-lg with more air around it, so a desktop window gets a
 * real column rather than a phone's margins.
 */
function AppShellContent({
  top,
  bottom,
  children,
}: {
  top: "screen" | "bar"
  bottom: "tab-bar" | "bubbles" | "edge"
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-screen-lg pr-[calc(1rem+env(safe-area-inset-right))] pl-[calc(1rem+var(--app-shell-inset-left))] md:pr-[calc(2rem+env(safe-area-inset-right))] md:pl-[calc(2rem+var(--app-shell-inset-left))]",
        top === "screen" ? "pt-[var(--app-shell-top)] md:pt-[max(var(--app-shell-top),2rem)]" : "pt-2 md:pt-4",
        // Bubbles stand taller than a pill: a disc, then its word under it.
        bottom === "tab-bar"
          ? "pb-[calc(5.5rem+env(safe-area-inset-bottom))]"
          : bottom === "bubbles"
            ? "pb-[calc(8rem+env(safe-area-inset-bottom))]"
            : "pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:pb-[calc(3rem+env(safe-area-inset-bottom))]"
      )}
    >
      {children}
    </div>
  )
}

export { AppShell, useAppShell, type AppShellScreen, type PushedScreen }
