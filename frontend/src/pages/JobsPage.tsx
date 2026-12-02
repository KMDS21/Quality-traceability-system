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
import { formatDate } from "@/lib/format"
import { ArrowDown, ArrowUp, Eye, Plus, Search, X } from "lucide-react"
import { toast } from "sonner"

interface JobForm {
  jobNo: string
  dieTypeId: string
  plantId: string
  materialBatchId: string
  notes: string
}

const emptyForm: JobForm = {
  jobNo: "",
  dieTypeId: "",
  plantId: "",
  materialBatchId: "",
  notes: "",
}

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
  const [stageIds, setStageIds] = useState<number[]>([])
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
      .then((data) => {
        setOptions(data)
        // Start empty — the user builds the sequence with the Add stage picker.
        setStageIds([])
      })
      .catch(() => setOptions(null))
  }, [])

  const needsSetup =
    !options ||
    options.batches.length === 0 ||
    options.dieTypes.length === 0 ||
    options.plants.length === 0 ||
    options.stages.length === 0

  const stageById = useMemo(
    () => new Map((options?.stages ?? []).map((stage) => [stage.id, stage])),
    [options]
  )
  const allStages = useMemo(
    () => [...(options?.stages ?? [])].sort((a, b) => a.orderNo - b.orderNo),
    [options]
  )
  const availableStages = useMemo(
    () => allStages.filter((stage) => !stageIds.includes(stage.id)),
    [allStages, stageIds]
  )

  const moveStage = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= stageIds.length) return
    setStageIds((current) => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target]!, next[index]!]
      return next
    })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const job = await jobsApi.create({
        jobNo: form.jobNo,
        dieTypeId: Number(form.dieTypeId),
        plantId: Number(form.plantId),
        materialBatchId: Number(form.materialBatchId),
        stageIds,
        notes: form.notes || null,
      })
      toast.success(`Job ${job.jobNo} created`)
      setOpen(false)
      setForm(emptyForm)
      setStageIds([])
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
                Enter the job details on the left and build the stage sequence on the right.
                The raw material cannot be changed later.
              </DialogDescription>
            </DialogHeader>
            {needsSetup && (
              <Alert>
                <AlertDescription>
                  Add at least one plant, die type and raw material first (Admin → Plants, Die
                  types, Raw material).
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
                  <Select
                    value={form.dieTypeId}
                    onValueChange={(value) => setForm({ ...form, dieTypeId: value })}
                  >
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
                  rows={5}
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
                      <p className="text-sm font-semibold">Stage sequence</p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {stageIds.length} {stageIds.length === 1 ? "stage" : "stages"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Click Add stage to pick from the configured stages, then use the arrows to
                    set the order.
                  </p>
                  <div className="max-h-[26rem] overflow-y-auto rounded-md border">
                  {stageIds.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground">Add at least one stage.</p>
                  ) : (
                    stageIds.map((id, index) => {
                      const stage = stageById.get(id)
                      return (
                        <div
                          key={id}
                          className="flex items-center gap-2 border-b px-2 py-1.5 last:border-b-0"
                        >
                          <span className="w-5 shrink-0 text-xs text-muted-foreground">
                            {index + 1}.
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {stage?.name ?? `Stage ${id}`}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {stage?.workstation?.name ?? "No workstation"}
                              {stage?.isActive === false ? " · inactive" : ""}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            disabled={index === 0}
                            onClick={() => moveStage(index, -1)}
                            aria-label="Move up"
                          >
                            <ArrowUp className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            disabled={index === stageIds.length - 1}
                            onClick={() => moveStage(index, 1)}
                            aria-label="Move down"
                          >
                            <ArrowDown className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              setStageIds((current) =>
                                current.filter((value) => value !== id)
                              )
                            }
                            aria-label="Remove"
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      )
                    })
                  )}
                </div>
                <Select
                                  value=""
                                  onValueChange={(value) =>
                                    setStageIds((current) => [...current, Number(value)])
                                  }
                                  disabled={availableStages.length === 0}
                                >
                                  <SelectTrigger className="w-full">
                                    <span className="flex items-center gap-2 text-sm">
                                      <Plus className="size-4" />
                                      {availableStages.length === 0 ? "All stages added" : "Add stage"}
                                    </span>
                                  </SelectTrigger>
                                  <SelectContent position="popper" align="start" className="max-h-80">
                                    {allStages.map((stage) => {
                                      const added = stageIds.includes(stage.id)
                                      return (
                                        <SelectItem key={stage.id} value={String(stage.id)} disabled={added}>
                                          {stage.orderNo}. {stage.name}
                                          {stage.workstation ? ` · ${stage.workstation.name}` : ""}
                                          {added ? " (added)" : ""}
                                        </SelectItem>
                                      )
                                    })}
                                  </SelectContent>
                                </Select>
                                {stageIds.length === 0 && (
                                  <p className="text-xs text-destructive">Add at least one stage.</p>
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
                                    !form.plantId ||
                                    !form.materialBatchId ||
                                    stageIds.length === 0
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
                    <TableCell className="hidden md:table-cell">{job.dieType?.name}</TableCell>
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
