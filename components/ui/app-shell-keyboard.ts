// AppFold app-shell, the keyboard half: mechanics, not looks. To change how
// the app looks, edit app-shell.tsx (or the theme); leave this file alone
// unless something here is measured to be wrong on a phone. Every number in
// it was measured in a WKWebView set up like the iOS shell's (2026-10-08),
// and two plausible-looking versions before this one made the app jump.
import * as React from "react"

const TEXT_TYPES = /^(text|search|email|url|tel|password|number)$/

function typesText(el: EventTarget | null): boolean {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly
  if (el instanceof HTMLInputElement) return TEXT_TYPES.test(el.type) && !el.readOnly
  return el instanceof HTMLElement && el.isContentEditable
}

// The keyboard's height as last seen, by window width (portrait, landscape).
// Before the first one, about what an iPhone's is with WebKit's bar above it.
const keyboardHeights = new Map<number, number>()
const keyboardHeight = {
  get: (width: number, height: number) =>
    keyboardHeights.get(width) ?? Math.round(height * (height > width ? 0.46 : 0.6)),
  set: (width: number, height: number) => keyboardHeights.set(width, Math.round(height)),
}

// How far below the screen's top a field is put, so the label above it shows too.
const LABEL_ROOM = 32

const scrollerOf = (field: Element) =>
  field.closest<HTMLElement>("[data-slot=app-shell-page],[data-slot=app-shell-pushed]")

// The highest a field may sit in its scroller. With no top bar the scroller
// starts at the very top of the window, under the clock and the menu button;
// its scroll-padding-top is what of it they cover (or a pushed screen's bar).
const topOf = (scroller: HTMLElement) =>
  scroller.getBoundingClientRect().top + (parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0) + LABEL_ROOM

/** Scrolls a field's screen until the field sits in the top `visible` px of the window. */
function reveal(field: HTMLElement, visible: number) {
  const scroller = scrollerOf(field)
  if (!scroller) return
  const r = field.getBoundingClientRect()
  const top = topOf(scroller)
  const bottom = visible - 16
  // A field taller than the space shows from its top, where typing starts.
  if (r.bottom > bottom) scroller.scrollTop += Math.min(r.bottom - bottom, r.top - top)
  else if (r.top < top) scroller.scrollTop -= top - r.top
}

/**
 * Where iOS would put a field it is about to focus, done inside the field's
 * own screen instead: centred in the space the keyboard will leave. A field
 * taller than half that space goes to the top of it.
 */
function centre(field: HTMLElement, visible: number) {
  const scroller = scrollerOf(field)
  if (!scroller) return
  const r = field.getBoundingClientRect()
  const top = topOf(scroller)
  const want = Math.max(top, visible / 2 - Math.min(r.height, visible / 2) / 2)
  scroller.scrollTop += r.top - want
}

/**
 * Keeps the shell on the part of the screen the keyboard leaves, and says
 * whether the keyboard is up.
 *
 * iOS shows a focused field by panning the whole web view until the field is
 * centred in what the keyboard leaves - the app slid under the status bar and
 * the tab bar rode up on the keyboard. Following that pan from here cannot
 * work: it animates on the system's side while the page only hears where it
 * started and ended, so the app visibly dropped and slid back. Nor does
 * moving the field on focus: iOS measured it before any focus handler ran.
 * (All measured in a WKWebView set up like the iOS shell's, 2026-10-08: a
 * field 60pt under the top bar was left alone, one 200pt down panned 108pt,
 * 330pt down 220pt.)
 *
 * So the tap is taken over. A tap on a field in the lower half shrinks the
 * shell to what the keyboard will leave, centres the field in that space
 * inside its own screen, and only then focuses it - iOS finds it where it
 * would have put it and pans nothing. A field already high enough keeps the
 * normal tap (and its caret where the finger was). The real keyboard height
 * replaces the guess as soon as the keyboard says it, and is the guess next
 * time.
 */
function useKeyboardViewport(): boolean {
  const [keyboard, setKeyboard] = React.useState(false)
  React.useEffect(() => {
    const root = document.documentElement
    const vv = window.visualViewport
    // Only a touch device brings up a keyboard over the app; on a laptop a
    // focused field is just a focused field.
    const touch = window.matchMedia("(pointer: coarse)").matches
    let tallest = 0
    let width = 0
    let typing = false
    let settle: ReturnType<typeof setTimeout> | undefined

    const setHeight = (height: number) => root.style.setProperty("--app-height", `${Math.round(height)}px`)
    const update = () => {
      const height = vv ? vv.height : window.innerHeight
      // Rotating is a new full height, not a keyboard.
      if (window.innerWidth !== width) {
        width = window.innerWidth
        tallest = 0
      }
      tallest = Math.max(tallest, height, window.innerHeight)
      const covered = tallest - height > 120
      if (covered) keyboardHeight.set(width, tallest - height)
      // While a field waits for its keyboard, the guess stands.
      if (covered || !typing || !settle) setHeight(height)
      root.style.setProperty("--app-top", `${Math.round(vv ? vv.offsetTop : 0)}px`)
      if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0)
      // Said as soon as a field takes focus, before the keyboard has moved,
      // so the tab bar is gone by the time the keyboard would cover it.
      // Only while a field has focus, though: Safari's toolbar growing back
      // as a page scrolls (on a public link) shrinks the view by more than
      // the 120px too, and read as a keyboard it hid the tab bar and whatever
      // sat at the bottom mid-scroll. The shell still fits the smaller view.
      const up = (covered && typesText(document.activeElement)) || (touch && typing)
      root.toggleAttribute("data-keyboard", up)
      setKeyboard(up)
      if (covered) {
        const field = document.activeElement
        if (typesText(field)) reveal(field as HTMLElement, height)
      }
    }
    // The shell at the height the keyboard is about to leave.
    const expect = () => {
      const visible = window.innerHeight - keyboardHeight.get(window.innerWidth, window.innerHeight)
      typing = true
      setHeight(visible)
      // No keyboard came (a hardware one is attached): the guess goes.
      clearTimeout(settle)
      settle = setTimeout(() => {
        settle = undefined
        update()
      }, 800)
      return visible
    }

    let tap: { x: number; y: number; at: number } | null = null
    const touchStart = (e: TouchEvent) => {
      const t = e.touches[0]
      tap = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: e.timeStamp } : null
    }
    const touchEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0]
      const start = tap
      tap = null
      // A tap: not a scroll, not a long press (that is text selection).
      if (!start || !t || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10 || e.timeStamp - start.at > 500) return
      const target = e.target as Element
      const field = (typesText(target) ? target : target.closest?.("label")?.control) as HTMLElement | null | undefined
      if (!field || !typesText(field) || field === document.activeElement || typing || !scrollerOf(field)) return
      const visible = window.innerHeight - keyboardHeight.get(window.innerWidth, window.innerHeight)
      const r = field.getBoundingClientRect()
      if (r.top + Math.min(r.height, visible / 2) / 2 <= visible / 2) return
      e.preventDefault()
      centre(field, expect())
      field.focus({ preventScroll: true })
      // The finger's spot moved with the field; the caret goes to the end.
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        try {
          field.setSelectionRange(field.value.length, field.value.length)
        } catch {
          // number fields have no selection
        }
      }
    }

    const focusIn = (e: FocusEvent) => {
      if (!typesText(e.target)) return
      // Focused some other way than a tap (a label, the keyboard's arrows,
      // code): get the space ready all the same.
      if (touch && !typing) reveal(e.target as HTMLElement, expect())
      typing = true
      update()
    }
    // Moving between fields (the keyboard's arrows) blurs one before it
    // focuses the next; looking a moment later keeps the bar from flashing.
    const focusOut = () =>
      setTimeout(() => {
        typing = typesText(document.activeElement)
        update()
      }, 0)

    update()
    vv?.addEventListener("resize", update)
    vv?.addEventListener("scroll", update)
    window.addEventListener("resize", update)
    window.addEventListener("scroll", update)
    document.addEventListener("focusin", focusIn)
    document.addEventListener("focusout", focusOut)
    if (touch) {
      document.addEventListener("touchstart", touchStart, { passive: true })
      document.addEventListener("touchend", touchEnd, { passive: false })
    }
    return () => {
      clearTimeout(settle)
      document.removeEventListener("touchstart", touchStart)
      document.removeEventListener("touchend", touchEnd)
      vv?.removeEventListener("resize", update)
      vv?.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      window.removeEventListener("scroll", update)
      document.removeEventListener("focusin", focusIn)
      document.removeEventListener("focusout", focusOut)
      root.removeAttribute("data-keyboard")
    }
  }, [])
  return keyboard
}


export { useKeyboardViewport }
