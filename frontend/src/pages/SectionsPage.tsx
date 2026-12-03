import { useCallback, useEffect, useMemo, useState } from "react"
import type { FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { apiError } from "@/api/client"
import { jobsApi, referencesApi, sectionsApi } from "@/api/endpoints"
import type { JobOptions, ListMeta, Reference, Section } from "@/api/types"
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
  DialogTrigger,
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
import { Textarea } from "@/components/ui/textarea"
import { DataTable } from "@/components/ui/data-table"
import { formatDate, formatHours, titleCase } from "@/lib/format"
import { Eye, Plus, Search, Trash2 } from "lucide-react"
import { toast } from "sonner"

interface SectionForm {
  referenceNo: string
  sectionNo: string
  dieTypeId: string
  plateTypeId: string
  complexity: string
  plantId: string
  materialBatchId: string
  rackNo: string
  dieCount: string
  notes: string
}

const emptyForm: SectionForm = {
  referenceNo: "",
  sectionNo: "",
  dieTypeId: "",
  plateTypeId: "",
  complexity: "none",
  plantId: "",
  materialBatchId: "",
  rackNo: "",
  dieCount: "3",
  notes: "",
}

const COMPLEXITIES = [
  { value: "simple", label: "Simple" },
  { value: "medium", label: "Medium" },
  { value: "complex", label: "Complex" },
]

export function SectionsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [sections, setSections] = useState<Section[]>([])
  const [meta, setMeta] = useState<ListMeta | null>(null)
  const [references, setReferences] = useState<Reference[]>([])
  const [options, setOptions] = useState<JobOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(() => searchParams.get("new") === "1")
  const [form, setForm] = useState<SectionForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<Section | null>(null)
  const [removing, setRemoving] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    sectionsApi
      .list({ page, limit, search: search || undefined })
      .then((result) => {
        setSections(result.data)
        setMeta(result.meta)
      })
      .catch((caught) => setError(apiError(caught)))
      .finally(() => setLoading(false))
  }, [page, search, limit])

  useEffect(() => {
    load()
  }, [load])

  const loadOptions = useCallback(() => {
    Promise.all([jobsApi.options(), referencesApi.list()])
      .then(([jobOptions, refs]) => {
        setOptions(jobOptions)
        setReferences(refs)
      })
      .catch(() => {
        setOptions(null)
        setReferences([])
      })
  }, [])

  useEffect(() => {
    loadOptions()
  }, [loadOptions])

  const needsSetup =
    !options ||
    options.batches.length === 0 ||
    options.dieTypes.length === 0 ||
    options.plateTypes.length === 0 ||
    options.plants.length === 0

  const platesForDie = useMemo(
    () =>
      (options?.plateTypes ?? []).filter(
        (plate) => String(plate.dieTypeId) === form.dieTypeId
      ),
    [options, form.dieTypeId]
  )

  const selectedPlate = useMemo(
    () => platesForDie.find((plate) => String(plate.id) === form.plateTypeId),
    [platesForDie, form.plateTypeId]
  )

  const needsComplexity = Boolean(selectedPlate?.hasComplexity)

  const template = useMemo(() => {
    if (!options || !form.plateTypeId) return undefined
    const complexity = needsComplexity ? form.complexity : "none"
    return options.templates.find(
      (item) =>
        String(item.plateTypeId) === form.plateTypeId && item.complexity === complexity
    )
  }, [options, form.plateTypeId, form.complexity, needsComplexity])

  const templateStages = useMemo(
    () => [...(template?.stages ?? [])].sort((a, b) => a.orderNo - b.orderNo),
    [template]
  )

  const templateHours = useMemo(
    () => templateStages.reduce((sum, row) => sum + (Number(row.plannedHours) || 0), 0),
    [templateStages]
  )

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setForm(emptyForm)
      if (searchParams.get("new")) {
        const params = new URLSearchParams(searchParams)
        params.delete("new")
        setSearchParams(params, { replace: true })
      }
    }
  }

  const changeDieType = (value: string) => {
    setForm((current) => ({
      ...current,
      dieTypeId: value,
      plateTypeId: "",
      complexity: "none",
    }))
  }

  const changePlateType = (value: string) => {
    const plate = platesForDie.find((item) => String(item.id) === value)
    setForm((current) => ({
      ...current,
      plateTypeId: value,
      complexity: plate?.hasComplexity ? "simple" : "none",
    }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const section = await sectionsApi.create({
        referenceNo: form.referenceNo.trim(),
        sectionNo: form.sectionNo.trim(),
        dieTypeId: Number(form.dieTypeId),
        plateTypeId: Number(form.plateTypeId),
        complexity: needsComplexity ? form.complexity : "none",
        plantId: Number(form.plantId),
        materialBatchId: Number(form.materialBatchId),
        rackNo: form.rackNo.trim() || null,
        dieCount: Number(form.dieCount),
        notes: form.notes || null,
      })
      toast.success(
        `Section ${section.sectionNo} created with ${section.dies.length} ${
          section.dies.length === 1 ? "die" : "dies"
        }`
      )
      setOpen(false)
      setForm(emptyForm)
      loadOptions()
      navigate(`/sections/${section.id}`)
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
      const result = await sectionsApi.remove(deleting.id)
      toast.success(
        `Section deleted${result.deletedJobs ? ` with ${result.deletedJobs} dies` : ""}`
      )
      setDeleting(null)
      load()
      loadOptions()
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Sections</h1>
          <p className="text-sm text-muted-foreground">
            A reference holds sections. Each section repeats the same die, plate and rack, and
            every die still runs its own job.
          </p>
        </div>
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button size="lg" className="w-full gap-2 shadow-sm sm:w-auto">
              <Plus className="size-4" />
              New section
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-5xl">
            <DialogHeader>
              <DialogTitle>Create a section</DialogTitle>
              <DialogDescription>
                The reference is the main work. The section repeats identical dies, stored in
                one rack, and each die becomes its own job with the plate's standard stages.
              </DialogDescription>
            </DialogHeader>

            {needsSetup && (
              <Alert>
                <AlertDescription>
                  Add at least one plant, die type, plate type and raw material first (Admin →
                  Plants, Die types, Plate types, Raw material).
                </AlertDescription>
              </Alert>
            )}

            <form onSubmit={submit} className="space-y-4">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 border-b pb-2">
                    <span className="grid size-6 place-items-center rounded bg-primary/10 text-xs font-semibold text-primary">
                      1
                    </span>
                    <p className="text-sm font-semibold">Reference & section</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="referenceNo">Reference number</Label>
                      <Input
                        id="referenceNo"
                        required
                        list="reference-numbers"
                        value={form.referenceNo}
                        onChange={(event) =>
                          setForm({ ...form, referenceNo: event.target.value })
                        }
                        placeholder="REF-2026-014"
                      />
                      <datalist id="reference-numbers">
                        {references.map((reference) => (
                          <option key={reference.id} value={reference.referenceNo} />
                        ))}
                      </datalist>
                      <p className="text-xs text-muted-foreground">
                        Pick an existing reference or type a new one.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sectionNo">Section number</Label>
                      <Input
                        id="sectionNo"
                        required
                        value={form.sectionNo}
                        onChange={(event) =>
                          setForm({ ...form, sectionNo: event.target.value })
                        }
                        placeholder="S-01"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="dieCount">Number of dies</Label>
                      <Input
                        id="dieCount"
                        type="number"
                        min="1"
                        max="50"
                        required
                        value={form.dieCount}
                        onChange={(event) =>
                          setForm({ ...form, dieCount: event.target.value })
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Each die gets its own job number and stage history.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rackNo">Rack number</Label>
                      <Input
                        id="rackNo"
                        value={form.rackNo}
                        onChange={(event) =>
                          setForm({ ...form, rackNo: event.target.value })
                        }
                        placeholder="R-12"
                      />
                      <p className="text-xs text-muted-foreground">
                        Shared by every die in this section. You can change it later.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Die type</Label>
                      <Select value={form.dieTypeId} onValueChange={changeDieType}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {options?.dieTypes.map((item) => (
                            <SelectItem key={item.id} value={String(item.id)}>
                              {item.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Plant</Label>
                      <Select
                        value={form.plantId}
                        onValueChange={(value) => setForm({ ...form, plantId: value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                        <SelectContent>
                          {options?.plants.map((item) => (
                            <SelectItem key={item.id} value={String(item.id)}>
                              {item.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Plate type</Label>
                      <Select
                        value={form.plateTypeId}
                        onValueChange={changePlateType}
                        disabled={!form.dieTypeId}
                      >
                        <SelectTrigger>
                          <SelectValue
                            placeholder={form.dieTypeId ? "Select" : "Choose a die type"}
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {platesForDie.map((item) => (
                            <SelectItem key={item.id} value={String(item.id)}>
                              {item.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Complexity</Label>
                      <Select
                        value={needsComplexity ? form.complexity : ""}
                        onValueChange={(value) => setForm({ ...form, complexity: value })}
                        disabled={!needsComplexity}
                      >
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              selectedPlate ? "Single process" : "Choose a plate type"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {COMPLEXITIES.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Raw material</Label>
                    <Select
                      value={form.materialBatchId}
                      onValueChange={(value) =>
                        setForm({ ...form, materialBatchId: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select an active raw material" />
                      </SelectTrigger>
                      <SelectContent>
                        {options?.batches.map((batch) => (
                          <SelectItem key={batch.id} value={String(batch.id)}>
                            {batch.materialType}
                            {batch.supplier?.name ? ` — ${batch.supplier.name}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes (optional)</Label>
                    <Textarea
                      id="notes"
                      rows={3}
                      value={form.notes}
                      onChange={(event) => setForm({ ...form, notes: event.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <div className="flex items-center gap-2">
                      <span className="grid size-6 place-items-center rounded bg-primary/10 text-xs font-semibold text-primary">
                        2
                      </span>
                      <p className="text-sm font-semibold">Process stages</p>
                    </div>
                    {template && (
                      <span className="text-xs text-muted-foreground">
                        {templateStages.length}{" "}
                        {templateStages.length === 1 ? "stage" : "stages"} ·{" "}
                        {formatHours(templateHours)}
                      </span>
                    )}
                  </div>

                  {!form.plateTypeId ? (
                    <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                      Choose a die type and plate type to see its standard stages.
                    </p>
                  ) : !template ? (
                    <Alert variant="destructive">
                      <AlertDescription>
                        No process template is set up for this plate
                        {needsComplexity ? ` at ${form.complexity} complexity` : ""}. Ask an
                        admin to configure it in Admin → Process templates.
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground">
                        Every die in this section copies these stages and hours.
                      </p>
                      <div className="max-h-[26rem] overflow-y-auto rounded-md border">
                        {templateStages.map((row, index) => (
                          <div
                            key={row.id}
                            className="flex items-center gap-2 border-b px-2 py-1.5 last:border-b-0"
                          >
                            <span className="w-5 shrink-0 text-xs text-muted-foreground">
                              {index + 1}.
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">
                                {row.stage?.name ?? `Stage ${row.stageId}`}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {row.stage?.workstation?.name ?? "No workstation"}
                              </p>
                            </div>
                            <span className="text-xs font-medium">
                              {formatHours(row.plannedHours)}
                            </span>
                          </div>
                        ))}
                        <div className="flex items-center justify-between bg-muted/50 px-2 py-2 text-xs font-semibold">
                          <span>Planned per die</span>
                          <span>{formatHours(templateHours)}</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    saving ||
                    !form.referenceNo.trim() ||
                    !form.sectionNo.trim() ||
                    !form.dieTypeId ||
                    !form.plateTypeId ||
                    (needsComplexity && form.complexity === "none") ||
                    !form.plantId ||
                    !form.materialBatchId ||
                    !(Number(form.dieCount) > 0) ||
                    !template
                  }
                >
                  {saving
                    ? "Creating..."
                    : `Create ${form.dieCount || 0} ${
                        Number(form.dieCount) === 1 ? "die" : "dies"
                      }`}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
            <div className="space-y-1 sm:min-w-48 sm:flex-1">
              <Label htmlFor="section-search" className="text-xs text-muted-foreground">
                Search reference, section or rack
              </Label>
              <Input
                id="section-search"
                value={search}
                onChange={(event) => {
                  setPage(1)
                  setSearch(event.target.value)
                }}
                placeholder="REF-2026-014, S-01 or R-12"
              />
            </div>
            <div className="space-y-1 sm:w-28">
              <Label className="text-xs text-muted-foreground">Per page</Label>
              <Select
                value={String(limit)}
                onValueChange={(value) => {
                  setPage(1)
                  setLimit(Number(value))
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => load()}>
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : sections.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No sections match these filters.
            </p>
          ) : (
            <DataTable<Section>
              rows={sections}
              rowKey={(section) => section.id}
              columns={[
                {
                  key: "reference",
                  header: "Reference / section",
                  title: true,
                  cell: (section) => (
                    <>
                      <Link
                        to={`/sections/${section.id}`}
                        className="hover:underline"
                      >
                        {section.reference?.referenceNo ?? "—"}
                      </Link>
                      <p className="text-xs font-normal text-muted-foreground">
                        {section.sectionNo}
                      </p>
                    </>
                  ),
                },
                {
                  key: "die",
                  header: "Die / plate",
                  headClassName: "hidden lg:table-cell",
                  className: "hidden lg:table-cell",
                  cell: (section) => (
                    <>
                      <p className="text-sm">{section.dieType?.name ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          section.plateType?.name,
                          section.complexity !== "none"
                            ? titleCase(section.complexity)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </>
                  ),
                },
                {
                  key: "rack",
                  header: "Rack",
                  cell: (section) =>
                    section.rackNo ? (
                      <Badge variant="outline">{section.rackNo}</Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    ),
                },
                {
                  key: "dies",
                  header: "Dies",
                  mobileLabel: "Dies",
                  cell: (section) => (
                    <>
                      <p className="text-sm font-medium">
                        {section.progress.total}{" "}
                        {section.progress.total === 1 ? "die" : "dies"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {section.progress.completed} completed
                        {section.progress.failed > 0
                          ? ` · ${section.progress.failed} failed`
                          : ""}
                      </p>
                    </>
                  ),
                },
                {
                  key: "material",
                  header: "Raw material",
                  headClassName: "hidden lg:table-cell",
                  className: "hidden lg:table-cell",
                  cell: (section) => (
                    <>
                      <p className="text-sm">{section.batch?.materialType ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">
                        {section.batch?.supplier?.name ?? ""}
                      </p>
                    </>
                  ),
                },
                {
                  key: "created",
                  header: "Created",
                  headClassName: "hidden sm:table-cell",
                  className: "hidden text-sm text-muted-foreground sm:table-cell",
                  cell: (section) => formatDate(section.createdAt),
                },
                {
                  key: "actions",
                  header: "Actions",
                  actions: true,
                  headClassName: "text-right",
                  className: "text-right",
                  cell: (section) => (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/sections/${section.id}`}>
                          <Eye className="size-4 md:mr-0 md:size-4" />
                          <span className="md:hidden">Open</span>
                        </Link>
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <Link
                          to={`/jobs?search=${encodeURIComponent(section.sectionNo)}`}
                        >
                          <Search className="size-4" />
                          <span className="md:hidden">Jobs</span>
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleting(section)}
                        aria-label="Delete section"
                      >
                        <Trash2 className="size-4" />
                        <span className="md:hidden">Delete</span>
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}

          {meta && meta.totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                Page {meta.page} of {meta.totalPages} · {meta.total} sections
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next && !removing) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete section {deleting?.reference?.referenceNo} / {deleting?.sectionNo}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This also deletes {deleting?.progress.total ?? 0}{" "}
              {deleting?.progress.total === 1 ? "die job" : "die jobs"} and their stage history.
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
              {removing ? "Deleting..." : "Delete section"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
