import { useEffect, useMemo, useState } from "react"
import type { FormEvent } from "react"
import { importedDiesApi, resourcesApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type { DieType, ImportedDie, ListMeta, Plant, Supplier } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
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
import { DataTable } from "@/components/ui/data-table"
import { Textarea } from "@/components/ui/textarea"
import { formatDate } from "@/lib/format"
import { CalendarRange, Download, Eye, Loader2, Package, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { toast } from "sonner"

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

type ImportedDieForm = {
  refNo: string
  dieTypeId: string
  supplierId: string
  plantId: string
  receiveDate: string
  rackNumber: string
  quantity: string
  status: string
  remarks: string
}

const EMPTY_FORM: ImportedDieForm = {
  refNo: "",
  dieTypeId: "",
  supplierId: "",
  plantId: "",
  receiveDate: "",
  rackNumber: "",
  quantity: "",
  status: "in_stock",
  remarks: "",
}

export function ImportedDiesPage() {
  const [rows, setRows] = useState<ImportedDie[]>([])
  const [meta, setMeta] = useState<ListMeta | null>(null)
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<ImportedDie | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [exporting, setExporting] = useState(false)

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [plants, setPlants] = useState<Plant[]>([])
  const [dieTypes, setDieTypes] = useState<DieType[]>([])
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ImportedDie | null>(null)
  const [form, setForm] = useState<ImportedDieForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<ImportedDie | null>(null)
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    resourcesApi
      .suppliers()
      .then((result) => setSuppliers(result.data))
      .catch(() => setSuppliers([]))
    resourcesApi
      .plants()
      .then((result) => setPlants(result.data))
      .catch(() => setPlants([]))
    resourcesApi
      .dieTypes()
      .then((result) => setDieTypes(result.data))
      .catch(() => setDieTypes([]))
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    resourcesApi
      .list<ImportedDie>("/imported-dies", {
        page,
        limit,
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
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
  }, [page, limit, search, from, to, reloadKey])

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

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  const openEdit = (row: ImportedDie) => {
    setEditing(row)
    setForm({
      refNo: row.refNo,
      dieTypeId: row.dieTypeId ? String(row.dieTypeId) : "",
      supplierId: row.supplierId ? String(row.supplierId) : "",
      plantId: row.plantId ? String(row.plantId) : "",
      receiveDate: row.receiveDate ?? "",
      rackNumber: row.rackNumber ?? "",
      quantity:
        row.quantity === null || row.quantity === undefined ? "" : String(row.quantity),
      status: row.status,
      remarks: row.remarks ?? "",
    })
    setOpen(true)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.refNo.trim()) {
      toast.error("Reference number is required")
      return
    }
    if (!form.dieTypeId) {
      toast.error("Die type is required")
      return
    }

    const payload = {
      refNo: form.refNo.trim(),
      dieTypeId: Number(form.dieTypeId),
      supplierId: form.supplierId ? Number(form.supplierId) : null,
      plantId: form.plantId ? Number(form.plantId) : null,
      receiveDate: form.receiveDate || null,
      rackNumber: form.rackNumber.trim() || null,
      quantity: form.quantity ? Number(form.quantity) : null,
      status: form.status || "in_stock",
      remarks: form.remarks.trim() || null,
    }

    setSaving(true)
    try {
      if (editing) {
        await importedDiesApi.update(editing.id, payload)
        toast.success("Imported die updated")
      } else {
        await importedDiesApi.create(payload)
        toast.success("Imported die added")
        setPage(1)
      }
      setOpen(false)
      setEditing(null)
      setForm(EMPTY_FORM)
      setReloadKey((key) => key + 1)
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setRemoving(true)
    try {
      await importedDiesApi.remove(deleting.id)
      toast.success(`${deleting.refNo} deleted`)
      setDeleting(null)
      setReloadKey((key) => key + 1)
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setRemoving(false)
    }
  }

  const exportPdf = async () => {
    setExporting(true)
    try {
      const collected: ImportedDie[] = []
      let currentPage = 1
      let totalPages = 1
      do {
        const result = await resourcesApi.list<ImportedDie>("/imported-dies", {
          page: currentPage,
          limit: 100,
          search: search || undefined,
          from: from || undefined,
          to: to || undefined,
        })
        collected.push(...result.data)
        totalPages = result.meta.totalPages
        currentPage += 1
      } while (currentPage <= totalPages)

      const { downloadImportedDiesReport } = await import("@/lib/pdf/importedDiesReport")
      downloadImportedDiesReport(collected, { from: from || undefined, to: to || undefined })
      toast.success(`PDF downloaded · ${collected.length} ${collected.length === 1 ? "die" : "dies"}`)
    } catch {
      toast.error("Could not create the PDF")
    } finally {
      setExporting(false)
    }
  }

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
        <Button className="w-full sm:w-auto" onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Add imported die
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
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
        <Card className="col-span-2 sm:col-span-1">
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
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="relative w-full max-w-sm">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search reference, die type, supplier or rack"
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor="from" className="text-xs text-muted-foreground">
                  From
                </Label>
                <Input
                  id="from"
                  type="date"
                  className="w-36"
                  value={from}
                  onChange={(event) => {
                    setFrom(event.target.value)
                    setPage(1)
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="to" className="text-xs text-muted-foreground">
                  To
                </Label>
                <Input
                  id="to"
                  type="date"
                  className="w-36"
                  value={to}
                  onChange={(event) => {
                    setTo(event.target.value)
                    setPage(1)
                  }}
                />
              </div>
              {(from || to) && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setFrom("")
                    setTo("")
                    setPage(1)
                  }}
                >
                  Clear
                </Button>
              )}
              <Button variant="outline" onClick={exportPdf} disabled={exporting || loading}>
                {exporting ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Download className="mr-2 size-4" />
                )}
                Export PDF
              </Button>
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
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarRange className="size-3.5" />
            Received:{" "}
            {from && to
              ? `${formatDate(from)} → ${formatDate(to)}`
              : from
                ? `From ${formatDate(from)}`
                : to
                  ? `Up to ${formatDate(to)}`
                  : "all dates"}
            {" · "}
            {total} {total === 1 ? "die" : "dies"}
          </p>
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
                {search
                  ? "No dies match your search."
                  : from || to
                    ? "No dies were received in this period."
                    : "No imported dies recorded yet."}
              </p>
              <p className="text-xs text-muted-foreground">
                Use the Add imported die button to record one.
              </p>
            </div>
          ) : (
            <>
              <DataTable<ImportedDie>
                rows={rows}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: "reference",
                    header: "Reference",
                    title: true,
                    cell: (row) => row.refNo,
                  },
                  {
                    key: "dieType",
                    header: "Die type",
                    cell: (row) => row.dieType?.name ?? "—",
                  },
                  {
                    key: "supplier",
                    header: "Supplier",
                    headClassName: "hidden md:table-cell",
                    className: "hidden md:table-cell",
                    cell: (row) => row.supplier?.name ?? "—",
                  },
                  {
                    key: "plant",
                    header: "Plant",
                    headClassName: "hidden md:table-cell",
                    className: "hidden md:table-cell",
                    cell: (row) => row.plant?.name ?? "—",
                  },
                  {
                    key: "rack",
                    header: "Rack no",
                    headClassName: "hidden lg:table-cell",
                    className: "hidden lg:table-cell",
                    cell: (row) => row.rackNumber ?? "—",
                  },
                  {
                    key: "quantity",
                    header: "Quantity",
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => row.quantity ?? "—",
                  },
                  {
                    key: "status",
                    header: "Status",
                    trailing: true,
                    cell: (row) => (
                      <Badge
                        variant="outline"
                        className={`capitalize ${statusClass(row.status)}`}
                      >
                        {statusLabel(row.status)}
                      </Badge>
                    ),
                  },
                  {
                    key: "received",
                    header: "Received",
                    headClassName: "hidden sm:table-cell",
                    className: "hidden text-sm text-muted-foreground sm:table-cell",
                    cell: (row) => formatDate(row.receiveDate),
                  },
                  {
                    key: "remarks",
                    header: "Remarks",
                    headClassName: "hidden xl:table-cell",
                    className:
                      "hidden max-w-56 truncate text-sm text-muted-foreground xl:table-cell",
                    cell: (row) => row.remarks ?? "—",
                  },
                  {
                    key: "actions",
                    header: "Actions",
                    actions: true,
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => (
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setSelected(row)}
                          aria-label="View"
                        >
                          <Eye className="size-4" />
                          <span className="md:hidden">View</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEdit(row)}
                          aria-label="Edit"
                        >
                          <Pencil className="size-4" />
                          <span className="md:hidden">Edit</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleting(row)}
                          aria-label="Delete"
                        >
                          <Trash2 className="size-4" />
                          <span className="md:hidden">Delete</span>
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />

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

      <Dialog open={open} onOpenChange={(value) => !value && !saving && setOpen(false)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit imported die" : "Add imported die"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update this die's details and storage information."
                : "Record a die bought in finished form with its supplier, plant and location."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="refNo">Reference number</Label>
              <Input
                id="refNo"
                value={form.refNo}
                onChange={(event) => setForm({ ...form, refNo: event.target.value })}
                placeholder="e.g. IMP-001"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="dieTypeId">Die type</Label>
                <Select
                  value={form.dieTypeId}
                  onValueChange={(value) => setForm({ ...form, dieTypeId: value })}
                >
                  <SelectTrigger id="dieTypeId">
                    <SelectValue placeholder="Select die type" />
                  </SelectTrigger>
                  <SelectContent>
                    {dieTypes.map((dieType) => (
                      <SelectItem key={dieType.id} value={String(dieType.id)}>
                        {dieType.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplierId">Supplier</Label>
                <Select
                  value={form.supplierId}
                  onValueChange={(value) => setForm({ ...form, supplierId: value })}
                >
                  <SelectTrigger id="supplierId">
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((supplier) => (
                      <SelectItem key={supplier.id} value={String(supplier.id)}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="plantId">Plant</Label>
                <Select
                  value={form.plantId}
                  onValueChange={(value) => setForm({ ...form, plantId: value })}
                >
                  <SelectTrigger id="plantId">
                    <SelectValue placeholder="Select plant" />
                  </SelectTrigger>
                  <SelectContent>
                    {plants.map((plant) => (
                      <SelectItem key={plant.id} value={String(plant.id)}>
                        {plant.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="receiveDate">Receive date</Label>
                <Input
                  id="receiveDate"
                  type="date"
                  value={form.receiveDate}
                  onChange={(event) => setForm({ ...form, receiveDate: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rackNumber">Rack number</Label>
                <Input
                  id="rackNumber"
                  value={form.rackNumber}
                  onChange={(event) => setForm({ ...form, rackNumber: event.target.value })}
                  placeholder="e.g. R-12"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity</Label>
                <Input
                  id="quantity"
                  type="number"
                  value={form.quantity}
                  onChange={(event) => setForm({ ...form, quantity: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => setForm({ ...form, status: value })}
                >
                  <SelectTrigger id="status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in_stock">In stock</SelectItem>
                    <SelectItem value="out_stock">Out of stock</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="remarks">Remarks</Label>
              <Textarea
                id="remarks"
                value={form.remarks}
                onChange={(event) => setForm({ ...form, remarks: event.target.value })}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save changes" : "Add die"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
              <Definition label="Die type" value={selected.dieType?.name ?? "—"} />
              <Definition label="Supplier" value={selected.supplier?.name ?? "—"} />
              <Definition label="Plant" value={selected.plant?.name ?? "—"} />
              <Definition label="Rack number" value={selected.rackNumber ?? "—"} />
              <Definition label="Quantity" value={selected.quantity?.toString() ?? "—"} />
              <Definition label="Receive date" value={formatDate(selected.receiveDate)} />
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
            <Button onClick={() => setSelected(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(value) => {
          if (!value && !removing) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.refNo ?? "this imported die"}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the die from the register. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={removing}
              onClick={(event) => {
                event.preventDefault()
                confirmDelete()
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {removing ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
