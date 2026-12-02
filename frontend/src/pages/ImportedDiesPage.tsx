import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { resourcesApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type { ImportedDie, ListMeta } from "@/api/types"
import { useAuth } from "@/context/AuthContext"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate } from "@/lib/format"
import { Eye, Package, Search, Settings2 } from "lucide-react"

const STATUS_LABELS: Record<string, string> = {
  in_stock: "In stock",
  out_stock: "Out of stock",
}

function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ")
}

function statusClass(status: string): string {
  const value = status.toLowerCase()
  if (["in_stock", "available", "new"].includes(value)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
  }
  if (["out_stock", "out_of_stock"].includes(value)) {
    return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
  }
  if (["deployed", "in_use", "installed"].includes(value)) {
    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
  }
  if (["damaged", "scrapped", "retired"].includes(value)) {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
  }
  return ""
}

function Definition({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground uppercase">{label}</p>
      <p className="text-sm font-medium break-words">{value}</p>
    </div>
  )
}

export function ImportedDiesPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<ImportedDie[]>([])
  const [meta, setMeta] = useState<ListMeta | null>(null)
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<ImportedDie | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    resourcesApi
      .list<ImportedDie>("/imported-dies", {
        page,
        limit,
        search: search || undefined,
      })
      .then((result) => {
        if (!active) return
        setRows(result.data)
        setMeta(result.meta)
      })
      .catch((caught) => {
        if (active) setError(apiError(caught))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, limit, search])

  const total = meta?.total ?? rows.length
  const totalQuantity = useMemo(
    () => rows.reduce((sum, row) => sum + (row.quantity ?? 0), 0),
    [rows]
  )
  const statuses = useMemo(() => {
    const counts = new Map<string, number>()
    rows.forEach((row) => counts.set(row.status, (counts.get(row.status) ?? 0) + 1))
    return [...counts.entries()]
  }, [rows])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Imported dies</h1>
            <Badge variant="secondary">{total} total</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Dies bought in finished form, with their full import details. They never appear in
            production analytics.
          </p>
        </div>
        {user?.role === "admin" && (
          <Button variant="outline" asChild>
            <Link to="/admin/imported-dies">
              <Settings2 className="mr-2 size-4" />
              Manage dies
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground uppercase">Dies on this page</p>
            <p className="text-2xl font-semibold">{rows.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground uppercase">Quantity on this page</p>
            <p className="text-2xl font-semibold">{totalQuantity}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground uppercase">Status mix on this page</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {statuses.length === 0 ? (
                <span className="text-sm text-muted-foreground">—</span>
              ) : (
                statuses.map(([status, count]) => (
                  <Badge key={status} variant="outline" className="gap-1 capitalize">
                    {statusLabel(status)}
                    <span className="text-muted-foreground">{count}</span>
                  </Badge>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end justify-between gap-3 space-y-0">
          <div className="relative w-full max-w-sm">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search reference, die type or source"
              className="pl-9"
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="w-28 space-y-1">
              <Label className="text-xs text-muted-foreground">Per page</Label>
              <Select
                value={String(limit)}
                onValueChange={(value) => {
                  setPage(1)
                  setLimit(Number(value))
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Package className="size-8 text-muted-foreground" />
              <p className="text-sm font-medium">
                {search ? "No dies match your search." : "No imported dies recorded yet."}
              </p>
              <p className="text-xs text-muted-foreground">
                {user?.role === "admin"
                  ? "Add them from Manage dies."
                  : "An administrator can add imported dies."}
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Die type</TableHead>
                    <TableHead className="hidden md:table-cell">Source</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Imported</TableHead>
                    <TableHead className="hidden lg:table-cell">Remarks</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.refNo}</TableCell>
                      <TableCell>{row.dieType}</TableCell>
                      <TableCell className="hidden md:table-cell">{row.source ?? "—"}</TableCell>
                      <TableCell className="text-right">{row.quantity ?? "—"}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`capitalize ${statusClass(row.status)}`}
                        >
                          {statusLabel(row.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                        {formatDate(row.importDate)}
                      </TableCell>
                      <TableCell className="hidden max-w-56 truncate text-sm text-muted-foreground lg:table-cell">
                        {row.remarks ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => setSelected(row)}>
                          <Eye className="size-4 sm:mr-1.5" />
                          <span className="hidden sm:inline">View</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
                <span>
                  Page {meta?.page ?? 1} of {meta?.totalPages || 1} · {total} dies
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={(meta?.page ?? 1) <= 1 || loading}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={(meta?.page ?? 1) >= (meta?.totalPages ?? 1) || loading}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              {selected?.refNo}
              {selected && (
                <Badge variant="outline" className={`capitalize ${statusClass(selected.status)}`}>
                  {statusLabel(selected.status)}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>Imported die record</DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Definition label="Die type" value={selected.dieType} />
              <Definition label="Source / vendor" value={selected.source ?? "—"} />
              <Definition label="Quantity" value={selected.quantity?.toString() ?? "—"} />
              <Definition label="Import date" value={formatDate(selected.importDate)} />
              <Definition label="Status" value={statusLabel(selected.status)} />
              <Definition label="Reference" value={selected.refNo} />
              <div className="sm:col-span-2">
                <p className="text-xs text-muted-foreground uppercase">Remarks</p>
                <p className="text-sm whitespace-pre-line break-words">
                  {selected.remarks?.trim() ? selected.remarks : "No remarks recorded."}
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            {user?.role === "admin" && (
              <Button variant="outline" asChild>
                <Link to="/admin/imported-dies">
                  <Settings2 className="mr-2 size-4" />
                  Manage dies
                </Link>
              </Button>
            )}
            <Button onClick={() => setSelected(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}