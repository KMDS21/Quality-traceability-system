import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/components/theme-provider"

type Theme = "dark" | "light" | "system"

function systemPrefersDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
}

function isDarkTheme(theme: Theme) {
  if (theme === "dark") return true
  if (theme === "light") return false
  return systemPrefersDark()
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [isDark, setIsDark] = useState(() =>
    typeof window === "undefined" ? false : isDarkTheme(theme)
  )

  useEffect(() => {
    setIsDark(isDarkTheme(theme))
    if (theme !== "system") return undefined

    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const handleChange = () => setIsDark(media.matches)
    media.addEventListener("change", handleChange)
    return () => media.removeEventListener("change", handleChange)
  }, [theme])

  const toggle = () => setTheme(isDark ? "light" : "dark")

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  )
}