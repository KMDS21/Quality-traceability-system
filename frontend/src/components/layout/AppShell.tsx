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
import { Separator } from "@/components/ui/separator"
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
    <div className="min-h-svh bg-muted/30">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur print:hidden">
        <div className="flex h-14 w-full items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
              DT
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">DTQS</p>
              <p className="text-xs text-muted-foreground">Die traceability</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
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
            {user?.role === "admin" && (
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
        </div>
      </header>

      <div className="flex w-full items-start gap-6 px-4 py-6 lg:px-6">
        <aside
          className={cn(
            "hidden shrink-0 transition-[width] duration-200 lg:block print:hidden",
            collapsed ? "w-16" : "w-56"
          )}
        >
          <div className="sticky top-20 flex h-[calc(100svh-6.5rem)] flex-col gap-4">
            <div className={cn("flex", collapsed ? "justify-center" : "justify-end")}>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
              </Button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
              <NavList items={mainNav} collapsed={collapsed} />
              {user?.role === "admin" && (
                <>
                  <Separator />
                  <div className="space-y-1">
                    {!collapsed && (
                      <p className="px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Administration
                      </p>
                    )}
                    <NavList items={adminNav} collapsed={collapsed} />
                  </div>
                </>
              )}
            </div>

            <div className="mt-auto border-t pt-4">
              <Button
                variant="ghost"
                onClick={handleLogout}
                title="Sign out"
                className={cn(
                  "w-full gap-3",
                  collapsed ? "justify-center px-2" : "justify-start px-3"
                )}
              >
                <LogOut className="size-4 shrink-0" />
                {!collapsed && <span>Sign out</span>}
              </Button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
