import { useEffect, useState } from "react"
import type { LucideIcon } from "lucide-react"
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  Factory,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  ScrollText,
  Tags,
  Users,
  Workflow,
  X,
} from "lucide-react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/ThemeToggle"
import { SnowToggle } from "@/components/ChristmasSnow"
import { BrandMark } from "@/components/BrandMark"
import { cn } from "@/lib/utils"

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const mainNav: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/sections", label: "Sections", icon: Layers },
  { to: "/jobs", label: "Jobs", icon: Factory },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/imported-dies", label: "Imported dies", icon: Package },
]

const adminNav: NavItem[] = [
  { to: "/admin/suppliers", label: "Suppliers", icon: Building2 },
  { to: "/admin/plants", label: "Plants", icon: Factory },
  { to: "/admin/workstations", label: "Workstations", icon: MapPin },
  { to: "/admin/batches", label: "Raw material", icon: Boxes },
  { to: "/admin/stages", label: "Stages", icon: Workflow },
  { to: "/admin/die-types", label: "Die types", icon: Tags },
  { to: "/admin/plate-types", label: "Plate types", icon: Layers },
  { to: "/admin/process-templates", label: "Process templates", icon: ClipboardList },
  { to: "/admin/fail-reasons", label: "Fail reasons", icon: AlertTriangle },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText },
]

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <nav className="space-y-1">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )
          }
        >
          <item.icon className="size-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const handlePopState = () => setMobileOpen(false)
    window.addEventListener("popstate", handlePopState)
    return () => window.removeEventListener("popstate", handlePopState)
  }, [])

  useEffect(() => {
    if (!mobileOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false)
    }
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [mobileOpen])

  const handleLogout = () => {
    setMobileOpen(false)
    logout()
    navigate("/login", { replace: true })
  }

  const closeMobile = () => setMobileOpen(false)

  const navigation = (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
      <div className="space-y-1">
        <p className="px-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Production
        </p>
        <NavList items={mainNav} onNavigate={closeMobile} />
      </div>

      {user?.role === "admin" && (
        <div className="space-y-1">
          <p className="px-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Administration
          </p>
          <NavList items={adminNav} onNavigate={closeMobile} />
        </div>
      )}
    </div>
  )

  const signOutButton = (
    <Button
      variant="outline"
      onClick={handleLogout}
      className="w-full justify-center gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
    >
      <LogOut className="size-4 shrink-0" />
      <span>Sign out</span>
    </Button>
  )

  return (
    <div className="min-h-svh bg-muted/30">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur print:hidden">
        <div className="flex h-14 w-full items-center gap-2 px-3 sm:gap-3 sm:px-4 lg:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
          >
            <Menu className="size-5" />
          </Button>

          <BrandMark className="size-8 sm:size-9" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold">Die Traceability</p>
            <p className="hidden truncate text-xs text-muted-foreground sm:block">
              Quality Tracking System
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-40 truncate text-sm font-medium">{user?.name}</p>
              <p className="max-w-40 truncate text-xs text-muted-foreground">
                {user?.email}
              </p>
            </div>
            <Badge variant="secondary" className="hidden capitalize sm:inline-flex">
              {user?.role}
            </Badge>
            <SnowToggle />
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 h-full w-full cursor-default bg-black/40 backdrop-blur-sm"
            onClick={closeMobile}
          />
          <aside
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r bg-background shadow-xl"
          >
            <div className="flex h-14 items-center gap-2 border-b px-3">
              <BrandMark className="size-8" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-semibold">Die Traceability</p>
                <p className="truncate text-xs text-muted-foreground">
                  Quality Tracking System
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto"
                onClick={closeMobile}
                aria-label="Close navigation"
              >
                <X className="size-5" />
              </Button>
            </div>

            {navigation}

            <div className="border-t p-3">{signOutButton}</div>
          </aside>
        </div>
      )}

      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100svh-3.5rem)] w-64 shrink-0 flex-col border-r bg-background lg:flex print:hidden">
          {navigation}
          <div className="border-t p-3">{signOutButton}</div>
        </aside>

        <main className="min-w-0 flex-1 px-3 py-5 sm:px-4 sm:py-6 lg:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
