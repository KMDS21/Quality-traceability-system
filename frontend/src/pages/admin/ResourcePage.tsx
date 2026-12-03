import { useCallback, useEffect, useMemo, useState } from "react"
import type { FormEvent } from "react"
import { api, apiError } from "@/api/client"
import { resourcesApi } from "@/api/endpoints"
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
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"

export interface ResourceField {
  name: string
  label: string
  type?: "text" | "number" | "date" | "textarea" | "select" | "checkbox" | "password"
  required?: boolean
  requiredOnEdit?: boolean
  createOnly?: boolean
  defaultValue?: string
  defaultChecked?: boolean
  options?: { value: string; label: string }[]
  optionsFrom?: "suppliers" | "plants" | "workstations" | "dieTypes"
  creatableFrom?: "workstations"
  placeholder?: string
}

export interface ResourceColumn {
  key: string
  label: string
  format?: "date" | "boolean" | "capitalize" | "yesNo"
}

export interface ResourceConfig {
  title: string
  description: string
  path: string
  array?: boolean
  searchable?: boolean
  reorderable?: boolean
  deletable?: boolean
  deleteWarning?: string
  params?: Record<string, unknown>
  columns: ResourceColumn[]
  fields: ResourceField[]
}

type Row = Record<string, unknown>
type FormState = Record<string, string | boolean>

function getValue(row: Row, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (value && typeof value === "object") {
      return (value as Record<string, unknown>)[key]
    }
    return undefined
  }, row)
}

function renderCell(row: Row, column: ResourceColumn) {
  const value = getValue(row, column.key)
  if (value === null || value === undefined || value === "") return "—"
  if (column.format === "date") return formatDate(String(value))
  if (column.format === "boolean") {
    return (
      <Badge variant={value ? "default" : "secondary"}>{value ? "Active" : "Inactive"}</Badge>
    )
  }
  if (column.format === "capitalize") {
    const text = String(value).replace(/_/g, " ")
    return text.charAt(0).toUpperCase() + text.slice(1)
  }
  if (column.format === "yesNo") return value ? "Yes" : "No"
  return String(value)
}

export function ResourcePage({ config }: { config: ResourceConfig }) {
  const [rows, setRows] = useState<Row[]>([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [form, setForm] = useState<FormState>({})
  const [saving, setSaving] = useState(false)
  const [options, setOptions] = useState<Record<string, { value: string; label: string }[]>>({})
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const [addName, setAddName] = useState("")
  const [addLocation, setAddLocation] = useState("")
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<Row | null>(null)
  const [removing, setRemoving] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    const params = { ...config.params, ...(search ? { search } : {}) }

    const request = config.array
      ? api.get(config.path, { params }).then((response) => response.data.data as Row[])
      : resourcesApi
          .list<Row>(config.path, { ...params, limit: 100 })
          .then((result) => result.data)

    request
      .then((data) => setRows(data))
      .catch((caught) => setError(apiError(caught)))
      .finally(() => setLoading(false))
  }, [config, search])

  useEffect(() => {
    load()
  }, [load])

  const loadOptions = useCallback(async (field: ResourceField) => {
    const source = field.optionsFrom ?? field.creatableFrom
    if (!source) return
    try {
      const items =
        source === "suppliers"
          ? (await resourcesApi.suppliers()).data
          : source === "plants"
            ? (await resourcesApi.plants()).data
            : source === "dieTypes"
              ? (await resourcesApi.dieTypes()).data
              : (await resourcesApi.workstations()).data
      setOptions((current) => ({
        ...current,
        [field.name]: items.map((item) => ({
          value: String(item.id),
          label:
            source === "workstations" && "location" in item && item.location
              ? `${item.name} · ${item.location}`
              : item.name,
        })),
      }))
    } catch {
      // Leave the select empty; the inline add still works.
    }
  }, [])

  useEffect(() => {
    config.fields.filter((field) => field.optionsFrom).forEach(loadOptions)
  }, [config, loadOptions])

  const defaults = useMemo(() => {
    const value: FormState = {}
    config.fields.forEach((field) => {
      if (field.type === "checkbox") value[field.name] = field.defaultChecked ?? true
      else if (field.defaultValue) value[field.name] = field.defaultValue
      else if (field.name === "status") value[field.name] = "active"
      else if (field.name === "role") value[field.name] = "manager"
      else value[field.name] = ""
    })
    return value
  }, [config])

  const openCreate = () => {
    setEditing(null)
    setForm(defaults)
    setAddingTo(null)
    setOpen(true)
  }

  const openEdit = (row: Row) => {
    const value: FormState = {}
    config.fields.forEach((field) => {
      const current = getValue(row, field.name)
      if (field.type === "checkbox") value[field.name] = Boolean(current)
      else value[field.name] = current === null || current === undefined ? "" : String(current)
    })
    setEditing(row)
    setForm(value)
    setAddingTo(null)
    setOpen(true)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const payload: Record<string, unknown> = {}

    for (const field of config.fields) {
      if (field.createOnly && editing) continue
      const raw = form[field.name]
      const required = editing ? field.requiredOnEdit : field.required

      if (field.type === "checkbox") {
        payload[field.name] = Boolean(raw)
        continue
      }
      if (typeof raw !== "string" || raw.trim() === "") {
        if (required) {
          toast.error(`${field.label} is required`)
          return
        }
        continue
      }
      payload[field.name] = field.type === "number" ? Number(raw) : raw.trim()
    }

    setSaving(true)
    try {
      if (editing) {
        await resourcesApi.update(config.path, Number(editing.id), payload)
        toast.success(`${config.title.replace(/s$/, "")} updated`)
      } else {
        await resourcesApi.create(config.path, payload)
        toast.success(`${config.title.replace(/s$/, "")} created`)
      }
      setOpen(false)
      load()
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setSaving(false)
    }
  }

  const addOption = async (field: ResourceField) => {
    const source = field.creatableFrom
    if (!source) return
    const name = addName.trim()
    if (name.length < 2) {
      toast.error("Workstation name needs at least 2 characters")
      return
    }
    setAdding(true)
    try {
      const created = await resourcesApi.create<{ id: number }>(`/${source}`, {
        name,
        location: addLocation.trim() || undefined,
      })
      await loadOptions(field)
      setForm((current) => ({ ...current, [field.name]: String(created.id) }))
      setAddingTo(null)
      setAddName("")
      setAddLocation("")
      toast.success("Workstation added")
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setAdding(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setRemoving(true)
    try {
      await resourcesApi.remove(config.path, Number(deleting.id))
      toast.success(
        `${String(
          deleting.name ?? deleting.materialType ?? deleting.refNo ?? config.title
        )} deleted`
      )
      setDeleting(null)
      load()
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setRemoving(false)
    }
  }

  const move = async (index: number, direction: -1 | 1) => {
    const next = [...rows]
    const target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setRows(next)
    try {
      await api.patch(`${config.path}/reorder`, { ids: next.map((row) => Number(row.id)) })
      toast.success("Order saved")
      load()
    } catch (caught) {
      toast.error(apiError(caught))
      load()
    }
  }

  const fieldOptions = (field: ResourceField) => field.options ?? options[field.name] ?? []

  const titleKey =
    config.columns.find((column) => column.key === "materialType")?.key ??
    config.columns[0]?.key

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{config.title}</h1>
          <p className="text-sm text-muted-foreground">{config.description}</p>
        </div>
        <Button className="w-full sm:w-auto" onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Add
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        {config.searchable && (
          <CardHeader>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${config.title.toLowerCase()}`}
              className="max-w-sm"
            />
          </CardHeader>
        )}
        <CardContent className={config.searchable ? "" : "pt-6"}>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Nothing here yet.</p>
          ) : (
            <DataTable
              rows={rows}
              rowKey={(row) => String(row.id)}
              columns={[
                ...config.columns.map((column) => ({
                  key: column.key,
                  header: column.label,
                  title: column.key === titleKey,
                  trailing: column.format === "boolean",
                  cell: (row: Row) => renderCell(row, column),
                })),
                {
                  key: "actions",
                  header: "Actions",
                  actions: true,
                  headClassName: "w-24 text-right",
                  className: "text-right",
                  cell: (row: Row) => (
                    <div className="flex justify-end gap-1">
                      {config.reorderable && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={rows.indexOf(row) === 0}
                            onClick={() => move(rows.indexOf(row), -1)}
                            aria-label="Move up"
                          >
                            <ArrowUp className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={rows.indexOf(row) === rows.length - 1}
                            onClick={() => move(rows.indexOf(row), 1)}
                            aria-label="Move down"
                          >
                            <ArrowDown className="size-4" />
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(row)}
                        aria-label="Edit"
                      >
                        <Pencil className="size-4" />
                        <span className="md:hidden">Edit</span>
                      </Button>
                      {config.deletable && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleting(row)}
                          aria-label="Delete"
                        >
                          <Trash2 className="size-4" />
                          <span className="md:hidden">Delete</span>
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${config.title.toLowerCase()}` : `Add ${config.title.toLowerCase()}`}
            </DialogTitle>
            <DialogDescription>
              Changes are saved to the API and recorded in the audit log.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            {config.fields.map((field) => {
              if (field.createOnly && editing) return null

              if (field.type === "checkbox") {
                return (
                  <div key={field.name} className="flex items-center gap-2">
                    <input
                      id={field.name}
                      type="checkbox"
                      className="size-4"
                      checked={Boolean(form[field.name])}
                      onChange={(event) =>
                        setForm({ ...form, [field.name]: event.target.checked })
                      }
                    />
                    <Label htmlFor={field.name}>{field.label}</Label>
                  </div>
                )
              }

              return (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor={field.name}>{field.label}</Label>
                  {field.type === "select" ? (
                    <>
                      <Select
                        value={String(form[field.name] ?? "")}
                        onValueChange={(value) => {
                          if (value === "__add_new__") {
                            setAddingTo(field.name)
                            setAddName("")
                            setAddLocation("")
                            return
                          }
                          setForm({ ...form, [field.name]: value })
                        }}
                      >
                        <SelectTrigger id={field.name}>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {fieldOptions(field).map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                          {field.creatableFrom && (
                            <SelectItem value="__add_new__" className="text-primary">
                              + Add new workstation
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      {field.creatableFrom && addingTo === field.name && (
                        <div className="space-y-2 rounded-md border bg-muted/40 p-3">
                          <p className="text-xs font-medium">New workstation</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Input
                              value={addName}
                              placeholder="Name, e.g. WS-01"
                              autoFocus
                              onChange={(event) => setAddName(event.target.value)}
                            />
                            <Input
                              value={addLocation}
                              placeholder="Location, e.g. Cutting bay"
                              onChange={(event) => setAddLocation(event.target.value)}
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setAddingTo(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={adding}
                              onClick={() => addOption(field)}
                            >
                              {adding ? "Adding..." : "Add workstation"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : field.type === "textarea" ? (
                    <Textarea
                      id={field.name}
                      value={String(form[field.name] ?? "")}
                      onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                    />
                  ) : (
                    <Input
                      id={field.name}
                      type={
                        field.type === "number"
                          ? "number"
                          : field.type === "date"
                            ? "date"
                            : field.type === "password"
                              ? "password"
                              : "text"
                      }
                      value={String(form[field.name] ?? "")}
                      placeholder={field.placeholder}
                      onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                    />
                  )}
                  {field.type === "password" && editing && (
                    <p className="text-xs text-muted-foreground">
                      Leave blank to keep the current password.
                    </p>
                  )}
                </div>
              )
            })}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !removing) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete{" "}
              {String(deleting?.name ?? deleting?.materialType ?? deleting?.refNo ?? "this record")}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {config.deleteWarning ? `${config.deleteWarning} ` : ""}
              This cannot be undone.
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
