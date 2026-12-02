import { useCallback, useEffect, useMemo, useState } from "react"
import type { FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { jobsApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type { Job, JobOptions, ListMeta } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/StatusBadge"
import { PulseDot } from "@/components/PulseDot"
import { formatDate, formatHours, titleCase } from "@/lib/format"
import { Eye, Plus, Search } from "lucide-react"
import { toast } from "sonner"

interface JobForm {
  jobNo: string
  dieTypeId: string
  plateTypeId: string
  complexity: string
  plantId: string
  materialBatchId: string
  notes: string
}

const emptyForm: JobForm = {
  jobNo: "",
  dieTypeId: "",
  plateTypeId: "",
  complexity: "none",
  plantId: "",
  materialBatchId: "",
  notes: "",
}

const COMPLEXITIES = [
  { value: "simple", label: "Simple" },
  { value: "medium", label: "Medium" },
  { value: "complex", label: "Complex" },
]

export function JobsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState(searchParams.get("status") ?? "all")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [jobs, setJobs] = useState<Job[]>([])
  const [meta, setMeta] = useState<ListMeta | null>(null)
  const [options, setOptions] = useState<JobOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<JobForm>(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    jobsApi
      .list({
        page,
        limit,
        search: search || undefined,
        status: status === "all" ? undefined : status,
      })
      .then((result) => {
        setJobs(result.data)
        setMeta(result.meta)
      })
      .catch((caught) => setError(apiError(caught)))
      .finally(() => setLoading(false))
  }, [page, search, status, limit])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    jobsApi
      .options()
      .then((data) => setOptions(data))
      .catch(() => setOptions(null))
  }, [])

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
      const job = await jobsApi.create({
        jobNo: form.jobNo,
        dieTypeId: Number(form.dieTypeId),
        plateTypeId: Number(form.plateTypeId),
        complexity: needsComplexity ? form.complexity : "none",
        plantId: Number(form.plantId),
        materialBatchId: Number(form.materialBatchId),
        notes: form.notes || null,
      })
      toast.success(`Job ${job.jobNo} created`)
      setOpen(false)
      setForm(emptyForm)
      navigate(`/jobs/${job.id}`)
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
          <p className="text-sm text-muted-foreground">
            Every production run, linked to one raw material and supplier.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="gap-2 shadow-sm">
              <Plus className="size-4" />
              New job
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-5xl">
            <DialogHeader>
              <DialogTitle>Create a job</DialogTitle>
              <DialogDescription>
                Pick the die, plate and complexity. The job copies that plate's standard stages
                and hours, and they stay fixed. The raw material cannot be changed later.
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
                    <p className="text-sm font-semibold">Job details</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="jobNo">Job number</Label>
                    <Input
                      id="jobNo"
                      required
                      value={form.jobNo}
                      onChange={(event) => setForm({ ...form, jobNo: event.target.value })}
                      placeholder="JOB-2041"
                    />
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
                      onValueChange={(value) => setForm({ ...form, materialBatchId: value })}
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
                      rows={4}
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
                        Copied from the plate template. The order and hours are fixed for this
                        job.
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
                          <span>Planned total</span>
                          <span>{formatHours(templateHours)}</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    saving ||
                    !form.jobNo ||
                    !form.dieTypeId ||
                    !form.plateTypeId ||
                    (needsComplexity && form.complexity === "none") ||
                    !form.plantId ||
                    !form.materialBatchId ||
                    !template
                  }
                >
                  {saving ? "Creating..." : "Create job"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1 space-y-1">
              <Label htmlFor="search" className="text-xs text-muted-foreground">
                Search job number
              </Label>
              <Input
                id="search"
                value={search}
                onChange={(event) => {
                  setPage(1)
                  setSearch(event.target.value)
                }}
                placeholder="JOB-2041"
              />
            </div>
            <div className="w-44 space-y-1">
              <Label className="text-xs text-muted-foreground">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => {
                  setPage(1)
                  setStatus(value)
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="in_progress">In progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
            <Button variant="outline" onClick={() => load()}>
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
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No jobs match these filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Raw material / supplier</TableHead>
                  <TableHead className="hidden md:table-cell">Die type</TableHead>
                  <TableHead className="hidden lg:table-cell">Current stage</TableHead>
                  <TableHead className="hidden sm:table-cell">Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => (
                  <TableRow key={job.id} className="cursor-pointer">
                    <TableCell className="font-medium">
                      <Link to={`/jobs/${job.id}`} className="hover:underline">
                        {job.jobNo}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={job.status} />
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{job.batch?.materialType}</p>
                      <p className="text-xs text-muted-foreground">
                        {job.batch?.supplier?.name}
                      </p>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <p className="text-sm">{job.dieType?.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {[
                          job.plateType?.name,
                          job.complexity && job.complexity !== "none"
                            ? titleCase(job.complexity)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {job.status === "in_progress" && job.currentStage ? (
                        <span className="flex items-center gap-2">
                          <PulseDot className="text-primary" size="size-2" />
                          <span className="font-medium">{job.currentStage.name}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {job.currentStage?.name ?? "—"}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                      {formatDate(job.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/jobs/${job.id}`}>
                            <Eye className="size-4 sm:mr-1.5" />
                            <span className="hidden sm:inline">View details</span>
                          </Link>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/trace?job=${encodeURIComponent(job.jobNo)}`}>
                            <Search className="size-4 sm:mr-1.5" />
                            <span className="hidden sm:inline">Traceability</span>
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {meta && meta.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Page {meta.page} of {meta.totalPages} · {meta.total} jobs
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
    </div>
  )
}
