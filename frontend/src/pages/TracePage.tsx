import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { resourcesApi, traceApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type {
  ProcessStage,
  StageLog,
  Supplier,
  TraceBatch,
  TraceJob,
  TraceSupplier,
} from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { StatusBadge } from "@/components/StatusBadge"
import { formatDate, formatDateTime, formatRate, titleCase } from "@/lib/format"
import { Search } from "lucide-react"

function StageHistory({ stages }: { stages: StageLog[] }) {
  if (stages.length === 0) {
    return <p className="text-sm text-muted-foreground">No stage actions recorded yet.</p>
  }
  return (
    <ol className="space-y-3">
      {stages.map((log) => (
        <li key={log.id} className="rounded-lg border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">
              {log.stage?.orderNo}. {log.stage?.name}
            </p>
            <Badge
              variant="outline"
              className={
                log.result === "pass"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-red-600 text-red-700"
              }
            >
              {titleCase(log.result)}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {log.performer?.name} · {formatDateTime(log.completedAt)}
            {log.attemptNo > 1 ? ` · attempt ${log.attemptNo}` : ""}
          </p>
          {log.failReason && (
            <p className="mt-1 text-sm text-red-700 dark:text-red-300">
              {log.failReason.name}
              {log.failNote ? ` — ${log.failNote}` : ""}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}

export function TracePage() {
  const [searchParams] = useSearchParams()
  const [jobNo, setJobNo] = useState(searchParams.get("job") ?? "")
  const [batchNo, setBatchNo] = useState("")
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [stages, setStages] = useState<ProcessStage[]>([])
  const [supplierId, setSupplierId] = useState("")
  const [jobResult, setJobResult] = useState<TraceJob | null>(null)
  const [batchResult, setBatchResult] = useState<TraceBatch | null>(null)
  const [supplierResult, setSupplierResult] = useState<TraceSupplier | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    resourcesApi
      .suppliers()
      .then((result) => setSuppliers(result.data))
      .catch(() => setSuppliers([]))
    resourcesApi
      .stages()
      .then(setStages)
      .catch(() => setStages([]))
  }, [])

  const run = async (action: () => Promise<void>) => {
    setLoading(true)
    setError(null)
    try {
      await action()
    } catch (caught) {
      setError(apiError(caught))
    } finally {
      setLoading(false)
    }
  }

  const searchJob = (event: FormEvent) => {
    event.preventDefault()
    if (!jobNo.trim()) return
    run(async () => setJobResult(await traceApi.job(jobNo.trim())))
  }

  useEffect(() => {
    const jobParam = searchParams.get("job")
    if (!jobParam) return
    setJobNo(jobParam)
    run(async () => setJobResult(await traceApi.job(jobParam)))
    // Only react to a new ?job= value, not to every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const searchBatch = (event: FormEvent) => {
    event.preventDefault()
    if (!batchNo.trim()) return
    run(async () => setBatchResult(await traceApi.batch(batchNo.trim())))
  }

  const searchSupplier = (value: string) => {
    setSupplierId(value)
    if (!value) return
    run(async () => setSupplierResult(await traceApi.supplier(Number(value))))
  }

  const orderedStages = [...stages].sort((a, b) => a.orderNo - b.orderNo)
  const completedStageIds = new Set(
    (jobResult?.stages ?? []).map((log) => log.stage?.id).filter(Boolean)
  )
  const completedStages = orderedStages.filter((stage) => completedStageIds.has(stage.id))
  const progressPercent =
    orderedStages.length === 0
      ? 0
      : Math.round((completedStages.length / orderedStages.length) * 100)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Traceability</h1>
        <p className="text-sm text-muted-foreground">
          Find the supplier behind a failed die, or see every job made from a batch.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="job">
        <TabsList>
          <TabsTrigger value="job">By job number</TabsTrigger>
          <TabsTrigger value="batch">By batch number</TabsTrigger>
          <TabsTrigger value="supplier">By supplier</TabsTrigger>
        </TabsList>

        <TabsContent value="job" className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <form onSubmit={searchJob} className="flex flex-wrap items-end gap-3">
                <div className="min-w-64 flex-1 space-y-2">
                  <Label htmlFor="trace-job">Job number</Label>
                  <Input
                    id="trace-job"
                    value={jobNo}
                    onChange={(event) => setJobNo(event.target.value)}
                    placeholder="e.g. JOB-1001"
                  />
                </div>
                <Button type="submit" disabled={loading}>
                  <Search className="mr-2 size-4" />
                  {loading ? "Searching…" : "Trace job"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {loading && <Skeleton className="h-48 w-full" />}

          {jobResult && !loading && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>{jobResult.job.jobNo}</CardTitle>
                  <CardDescription>
                    {jobResult.job.dieType?.name} · {jobResult.job.plant?.name} ·{" "}
                    {formatDate(jobResult.job.createdAt)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Result</p>
                    <div className="mt-1">
                      <StatusBadge status={jobResult.job.status} />
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Supplier</p>
                    <p className="font-medium">{jobResult.supplier?.name ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Batch</p>
                    <p className="font-medium">{jobResult.batch?.batchNo ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Material</p>
                    <p className="font-medium">{jobResult.batch?.materialType ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Current stage</p>
                    <p className="font-medium">
                      {jobResult.job.status === "in_progress"
                        ? jobResult.job.currentStage?.name ?? "—"
                        : "Finished"}
                    </p>
                  </div>
                  <div className="space-y-2 sm:col-span-2 lg:col-span-4">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {completedStages.length} of {orderedStages.length} stages complete
                      </span>
                      <span>{progressPercent}%</span>
                    </div>
                    <Progress value={progressPercent} />
                    <p className="text-xs text-muted-foreground">
                      {completedStages.length > 0
                        ? `Through ${completedStages[completedStages.length - 1]?.name}`
                        : "No stage completed yet"}
                      {jobResult.job.status === "in_progress" && jobResult.job.currentStage
                        ? ` · now at ${jobResult.job.currentStage.name}`
                        : ""}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {jobResult.failure && (
                <Alert variant="destructive">
                  <AlertDescription>
                    Failed at {jobResult.failure.stage?.name} —{" "}
                    {jobResult.failure.failReason?.name}
                    {jobResult.failure.failNote ? `: ${jobResult.failure.failNote}` : ""}
                  </AlertDescription>
                </Alert>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Stage history</CardTitle>
                  <CardDescription>Who did what, and when.</CardDescription>
                </CardHeader>
                <CardContent>
                  <StageHistory stages={jobResult.stages} />
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="batch" className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <form onSubmit={searchBatch} className="flex flex-wrap items-end gap-3">
                <div className="min-w-64 flex-1 space-y-2">
                  <Label htmlFor="trace-batch">Batch number</Label>
                  <Input
                    id="trace-batch"
                    value={batchNo}
                    onChange={(event) => setBatchNo(event.target.value)}
                    placeholder="e.g. B-1001"
                  />
                </div>
                <Button type="submit" disabled={loading}>
                  <Search className="mr-2 size-4" />
                  {loading ? "Searching…" : "Trace batch"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {batchResult && !loading && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>
                    Batch {batchResult.batch.batchNo} · {batchResult.supplier?.name}
                  </CardTitle>
                  <CardDescription>
                    {batchResult.batch.materialType} · received{" "}
                    {formatDate(batchResult.batch.receivedDate)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Jobs</p>
                    <p className="text-2xl font-semibold">{batchResult.summary.total}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Finished</p>
                    <p className="text-2xl font-semibold">{batchResult.summary.finished}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Failed</p>
                    <p className="text-2xl font-semibold">{batchResult.summary.failed}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Failure rate</p>
                    <p className="text-2xl font-semibold">
                      {formatRate(batchResult.summary.failureRate)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Jobs from this batch</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Job</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Die type</TableHead>
                        <TableHead>Finished</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {batchResult.jobs.map((job) => (
                        <TableRow key={job.id}>
                          <TableCell className="font-medium">{job.jobNo}</TableCell>
                          <TableCell>
                            <StatusBadge status={job.status} />
                          </TableCell>
                          <TableCell>{job.dieType?.name}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDateTime(job.finishedAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="supplier" className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="max-w-md space-y-2">
                <Label>Supplier</Label>
                <Select value={supplierId} onValueChange={searchSupplier}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a supplier" />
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
            </CardContent>
          </Card>

          {supplierResult && !loading && (
            <Card>
              <CardHeader>
                <CardTitle>{supplierResult.supplier.name}</CardTitle>
                <CardDescription>
                  {supplierResult.total} batches · {supplierResult.supplier.contact ?? "No contact"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Batch</TableHead>
                      <TableHead>Material</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Finished</TableHead>
                      <TableHead className="text-right">Failed</TableHead>
                      <TableHead className="text-right">Failure rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supplierResult.batches.map((batch) => (
                      <TableRow key={batch.id}>
                        <TableCell className="font-medium">{batch.batchNo}</TableCell>
                        <TableCell>{batch.materialType}</TableCell>
                        <TableCell className="capitalize">{batch.status}</TableCell>
                        <TableCell className="text-right">{batch.finishedJobs}</TableCell>
                        <TableCell className="text-right">{batch.failedJobs}</TableCell>
                        <TableCell className="text-right">
                          {formatRate(batch.failureRate)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
