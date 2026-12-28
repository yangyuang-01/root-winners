// shadcn/ui drawer (new-york-v4), MIT - https://ui.shadcn.com/docs/components/drawer
//
// A bottom sheet on a phone; in a wide window (768px and up) the same
// Drawer opens as a centred pop-up instead (2026-12-17) - a sheet the width
// of a monitor, rising from its bottom edge, read as a phone screen
// stretched. The same parts, so an app writes one Drawer; under the hood a
// wide window gets Radix's Dialog. A drawer from a side or the top
// (direction) stays a drawer at every width.
import * as React from "react"
import { cn } from "./utils"
import { Drawer as DrawerPrimitive } from "vaul"
import { Dialog as DialogPrimitive } from "radix-ui"
import { XIcon } from "lucide-react"

/** A wide window (md, 768px and up): the bottom sheet is a pop-up there. */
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

/** Whether this Drawer is drawn as a pop-up, for its parts. */
const AsPopup = React.createContext(false)

function Drawer({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  const wide = useWide()
  const bottom = !props.direction || props.direction === "bottom"
  if (wide && bottom) {
    // Only what a dialog understands: the sheet's own options (snap points,
    // drag handling) mean nothing in a pop-up.
    const { open, defaultOpen, onOpenChange, modal, children } = props
    return (
      <AsPopup.Provider value={true}>
        <DialogPrimitive.Root data-slot="drawer" open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} modal={modal}>
          {children}
        </DialogPrimitive.Root>
      </AsPopup.Provider>
    )
  }
  return <DrawerPrimitive.Root data-slot="drawer" {...props} />
}

function DrawerTrigger({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  if (React.useContext(AsPopup)) return <DialogPrimitive.Trigger data-slot="drawer-trigger" {...props} />
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  if (React.useContext(AsPopup)) return <DialogPrimitive.Portal data-slot="drawer-portal" {...props} />
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  if (React.useContext(AsPopup)) return <DialogPrimitive.Close data-slot="drawer-close" {...props} />
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  if (React.useContext(AsPopup))
    return (
      <DialogPrimitive.Overlay
        data-slot="drawer-overlay"
        className={cn(
          "fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
          className
        )}
        {...props}
      />
    )
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  )
}

function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  if (React.useContext(AsPopup))
    return (
      <DrawerPortal data-slot="drawer-portal">
        <DrawerOverlay />
        <DialogPrimitive.Content
          data-slot="drawer-content"
          // The pop-up a sheet becomes: the sheet's own layout (a column,
          // header, body, footer) in a card in the middle of the window.
          className={cn(
            "group/drawer-content fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[min(32rem,calc(100%-4rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-2xl border bg-card shadow-2xl duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            className
          )}
          {...(props as React.ComponentProps<typeof DialogPrimitive.Content>)}
        >
          {children}
          <DialogPrimitive.Close
            data-slot="drawer-close"
            aria-label="Close"
            className="absolute top-4 right-4 rounded-full p-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&_svg]:size-4"
          >
            <XIcon />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DrawerPortal>
    )
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          "group/drawer-content fixed z-50 flex h-auto flex-col bg-card",
          "data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80dvh] data-[vaul-drawer-direction=top]:rounded-b-lg data-[vaul-drawer-direction=top]:border-b",
          "data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-0 data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80dvh] data-[vaul-drawer-direction=bottom]:rounded-t-lg data-[vaul-drawer-direction=bottom]:border-t",
          "data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:right-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=right]:sm:max-w-sm",
          "data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:left-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=left]:sm:max-w-sm",
          className
        )}
        {...props}
      >
        <div className="mx-auto mt-4 hidden h-2 w-[100px] shrink-0 rounded-full bg-muted group-data-[vaul-drawer-direction=bottom]/drawer-content:block" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex flex-col gap-0.5 p-4 md:pr-12 group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center group-data-[vaul-drawer-direction=top]/drawer-content:text-center md:gap-1.5 md:text-left",
        className
      )}
      {...props}
    />
  )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]", className)}
      {...props}
    />
  )
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  if (React.useContext(AsPopup))
    return <DialogPrimitive.Title data-slot="drawer-title" className={cn("font-semibold text-foreground", className)} {...props} />
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn("font-semibold text-foreground", className)}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  if (React.useContext(AsPopup))
    return (
      <DialogPrimitive.Description data-slot="drawer-description" className={cn("text-sm text-muted-foreground", className)} {...props} />
    )
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}
