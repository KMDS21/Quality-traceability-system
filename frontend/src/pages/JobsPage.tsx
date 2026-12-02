import { useCallback, useEffect, useState } from "react"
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
import { Eye, Plus, Search } from "lucide-react"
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
    jobsApi.options().then(setOptions).catch(() => setOptions(null))
  }, [])

  const needsSetup =
    !options ||
    options.batches.length === 0 ||
    options.dieTypes.length === 0 ||
    options.plants.length === 0

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      const job = await jobsApi.create({
        jobNo: form.jobNo,
        dieTypeId: Number(form.dieTypeId),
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
            Every production run, linked to one material batch and supplier.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="gap-2 shadow-sm">
              <Plus className="size-4" />
              New job
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a job</DialogTitle>
              <DialogDescription>
                The job starts at the first active stage. The batch cannot be changed later.
              </DialogDescription>
            </DialogHeader>
            {needsSetup && (
              <Alert>
                <AlertDescription>
                  Add at least one plant, die type and material batch first (Admin → Plants, Die
                  types, Material batches).
                </AlertDescription>
              </Alert>
            )}
            <form onSubmit={submit} className="space-y-4">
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
                <Label>Material batch</Label>
                <Select
                  value={form.materialBatchId}
                  onValueChange={(value) => setForm({ ...form, materialBatchId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select an active batch" />
                  </SelectTrigger>
                  <SelectContent>
                    {options?.batches.map((batch) => (
                      <SelectItem key={batch.id} value={String(batch.id)}>
                        {batch.batchNo} — {batch.supplier?.name} ({batch.materialType})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Textarea
                  id="notes"
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                />
              </div>
              <DialogFooter>
                <Button
                  type="submit"
                  disabled={
                    saving ||
                    !form.jobNo ||
                    !form.dieTypeId ||
                    !form.plantId ||
                    !form.materialBatchId
                  }
                >
                  {saving ? "Creating…" : "Create job"}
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
                  <TableHead>Batch / supplier</TableHead>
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
                      <p className="text-sm">{job.batch?.batchNo}</p>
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
