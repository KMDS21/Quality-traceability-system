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
  Package,
  ScrollText,
  Search,
  Tags,
  Users,
  Workflow,
} from "lucide-react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/ThemeToggle"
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
  { to: "/trace", label: "Traceability", icon: Search },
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
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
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

function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="flex w-full gap-1 overflow-x-auto px-2 py-2">
      {mainNav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )
          }
        >
          <item.icon className="size-3.5" />
          {item.label}
        </NavLink>
      ))}
      {isAdmin && (
        <NavLink
          to="/admin/suppliers"
          className={({ isActive }) =>
            cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )
          }
        >
          <Boxes className="size-3.5" />
          Admin
        </NavLink>
      )}
    </div>
  )
}

export function AppShell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate("/login", { replace: true })
  }

  return (
    <div className="min-h-svh bg-muted/30">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur print:hidden">
        <div className="flex h-14 w-full items-center gap-3 px-4 lg:px-6">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            DT
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold">Die Traceability</p>
            <p className="truncate text-xs text-muted-foreground">
              Quality Tracking System
            </p>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">{user?.name}</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <Badge variant="secondary" className="capitalize">
              {user?.role}
            </Badge>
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

        <div className="border-t lg:hidden">
          <MobileNav isAdmin={user?.role === "admin"} />
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100svh-3.5rem)] w-64 shrink-0 flex-col border-r bg-background lg:flex print:hidden">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
            <div className="space-y-1">
              <p className="px-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Production
              </p>
              <NavList items={mainNav} />
            </div>

            {user?.role === "admin" && (
              <div className="space-y-1">
                <p className="px-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Administration
                </p>
                <NavList items={adminNav} />
              </div>
            )}
          </div>

          <div className="border-t p-3">
            <Button
              variant="outline"
              onClick={handleLogout}
              className="w-full justify-center gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
            >
              <LogOut className="size-4 shrink-0" />
              <span>Sign out</span>
            </Button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 lg:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
