import type { LucideIcon } from "lucide-react"
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Building2,
  Factory,
  LayoutDashboard,
  LogOut,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  Tags,
  Users,
  Workflow,
} from "lucide-react"
import { useState } from "react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const mainNav: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/jobs", label: "Jobs", icon: Factory },
  { to: "/trace", label: "Traceability", icon: Search },
  { to: "/reports", label: "Reports", icon: BarChart3 },
]

const adminNav: NavItem[] = [
  { to: "/admin/suppliers", label: "Suppliers", icon: Building2 },
  { to: "/admin/plants", label: "Plants", icon: Factory },
  { to: "/admin/batches", label: "Material batches", icon: Boxes },
  { to: "/admin/stages", label: "Stages", icon: Workflow },
  { to: "/admin/die-types", label: "Die types", icon: Tags },
  { to: "/admin/fail-reasons", label: "Fail reasons", icon: AlertTriangle },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/imported-dies", label: "Imported dies", icon: Package },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText },
]

function NavList({
  items,
  collapsed,
  onNavigate,
}: {
  items: NavItem[]
  collapsed?: boolean
  onNavigate?: () => void
}) {
  return (
    <nav className="space-y-1">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-md py-2 text-sm font-medium transition-colors",
              collapsed ? "justify-center px-2" : "px-3",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )
          }
        >
          <item.icon className="size-4 shrink-0" />
          {!collapsed && <span className="truncate">{item.label}</span>}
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
  const [collapsed, setCollapsed] = useState(
    () => window.localStorage.getItem("dtqs.sidebar") === "collapsed"
  )

  const toggleSidebar = () => {
    setCollapsed((previous) => {
      const next = !previous
      window.localStorage.setItem("dtqs.sidebar", next ? "collapsed" : "expanded")
      return next
    })
  }

  const handleLogout = () => {
    logout()
    navigate("/login", { replace: true })
  }

  return (
    <div className="flex min-h-svh bg-muted/30">
      <aside
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r bg-background transition-[width] duration-200 lg:flex print:hidden",
          collapsed ? "w-16" : "w-64"
        )}
      >
        <div
          className={cn(
            "flex min-h-16 items-center gap-3 border-b px-4 py-3",
            collapsed && "justify-center px-2"
          )}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            DT
          </span>
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold">Die Traceability</p>
              <p className="truncate text-xs text-muted-foreground">
                Quality Tracking System
              </p>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Production
              </p>
            )}
            <NavList items={mainNav} collapsed={collapsed} />
          </div>

          {user?.role === "admin" && (
            <div className="space-y-1">
              {!collapsed && (
                <p className="px-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Administration
                </p>
              )}
              <NavList items={adminNav} collapsed={collapsed} />
            </div>
          )}
        </div>

        <div className="space-y-1 border-t p-3">
          <Button
            variant="ghost"
            onClick={toggleSidebar}
            title={collapsed ? "Expand panel" : "Collapse panel"}
            className={cn("w-full gap-3", collapsed ? "justify-center px-2" : "justify-start")}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4 shrink-0" />
            ) : (
              <PanelLeftClose className="size-4 shrink-0" />
            )}
            {!collapsed && <span>Collapse panel</span>}
          </Button>
          <Button
            variant="ghost"
            onClick={handleLogout}
            title="Sign out"
            className={cn("w-full gap-3", collapsed ? "justify-center px-2" : "justify-start")}
          >
            <LogOut className="size-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur print:hidden">
          <div className="flex h-14 w-full items-center gap-4 px-4 lg:px-6">
            <div className="flex items-center gap-3 lg:hidden">
              <span className="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
                DT
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">DTQS</p>
                <p className="text-xs text-muted-foreground">Die traceability</p>
              </div>
            </div>

            <div className="ml-auto flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <Badge variant="secondary" className="capitalize">
                {user?.role}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                aria-label="Sign out"
                className="lg:hidden"
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          </div>

          <div className="border-t lg:hidden">
            <MobileNav isAdmin={user?.role === "admin"} />
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 lg:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
