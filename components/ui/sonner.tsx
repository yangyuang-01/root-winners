// shadcn/ui sonner (new-york-v4), MIT - https://ui.shadcn.com/docs/components/sonner
// AppFold: the theme comes from the SDK's data-appfold-theme on <html> (it
// arrives after AppFold.ready(), and changes with the device), not next-themes.
import * as React from "react"
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, toast, type ToasterProps } from "sonner"

function useAppFoldTheme(): ToasterProps["theme"] {
  const read = () => {
    const t = document.documentElement.dataset.appfoldTheme
    return t === "dark" || t === "light" ? t : "system"
  }
  const [theme, setTheme] = React.useState<ToasterProps["theme"]>(read)
  React.useEffect(() => {
    const observer = new MutationObserver(() => setTheme(read()))
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-appfold-theme"],
    })
    return () => observer.disconnect()
  }, [])
  return theme
}

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useAppFoldTheme()

  return (
    <Sonner
      theme={theme}
      position="top-center"
      offset={{ top: "calc(env(safe-area-inset-top) + 12px)" }}
      // Between the menu button and its mirror, or a toast slides under it.
      mobileOffset={{
        top: "calc(env(safe-area-inset-top) + 12px)",
        left: "max(16px, var(--appfold-menu-inset-right, 0px))",
        right: "max(16px, var(--appfold-menu-inset-right, 0px))",
      }}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster, toast }
