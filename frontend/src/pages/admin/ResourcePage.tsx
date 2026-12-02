import { useCallback, useEffect, useMemo, useState } from "react"
import type { FormEvent } from "react"
import { api, apiError } from "@/api/client"
import { resourcesApi } from "@/api/endpoints"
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
import { Textarea } from "@/components/ui/textarea"
import { formatDate } from "@/lib/format"
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react"
import { toast } from "sonner"

export interface ResourceField {
  name: string
  label: string
  type?: "text" | "number" | "date" | "textarea" | "select" | "checkbox" | "password"
  required?: boolean
  requiredOnEdit?: boolean
  createOnly?: boolean
  defaultValue?: string
  options?: { value: string; label: string }[]
  optionsFrom?: "suppliers" | "plants"
  placeholder?: string
}

export interface ResourceColumn {
  key: string
  label: string
  format?: "date" | "boolean" | "capitalize"
}

export interface ResourceConfig {
  title: string
  description: string
  path: string
  array?: boolean
  searchable?: boolean
  reorderable?: boolean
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

  useEffect(() => {
    const remoteFields = config.fields.filter((field) => field.optionsFrom)
    remoteFields.forEach((field) => {
      const loader =
        field.optionsFrom === "suppliers"
          ? resourcesApi.suppliers().then((result) => result.data)
          : resourcesApi.plants().then((result) => result.data)
      loader
        .then((items) => {
          setOptions((current) => ({
            ...current,
            [field.name]: items.map((item) => ({
              value: String(item.id),
              label: item.name,
            })),
          }))
        })
        .catch(() => undefined)
    })
  }, [config])

  const defaults = useMemo(() => {
    const value: FormState = {}
    config.fields.forEach((field) => {
      if (field.type === "checkbox") value[field.name] = true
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{config.title}</h1>
          <p className="text-sm text-muted-foreground">{config.description}</p>
        </div>
        <Button onClick={openCreate}>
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
            <Table>
              <TableHeader>
                <TableRow>
                  {config.columns.map((column) => (
                    <TableHead key={column.key}>{column.label}</TableHead>
                  ))}
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={String(row.id)}>
                    {config.columns.map((column) => (
                      <TableCell key={column.key}>{renderCell(row, column)}</TableCell>
                    ))}
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {config.reorderable && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={index === 0}
                              onClick={() => move(index, -1)}
                              aria-label="Move up"
                            >
                              <ArrowUp className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={index === rows.length - 1}
                              onClick={() => move(index, 1)}
                              aria-label="Move down"
                            >
                              <ArrowDown className="size-4" />
                            </Button>
                          </>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(row)}
                          aria-label="Edit"
                        >
                          <Pencil className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
                    <Select
                      value={String(form[field.name] ?? "")}
                      onValueChange={(value) => setForm({ ...form, [field.name]: value })}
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
                      </SelectContent>
                    </Select>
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
    </div>
  )
}
