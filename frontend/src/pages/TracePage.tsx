import { useEffect, useMemo, useState } from "react"
import type { FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { resourcesApi, traceApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type {
  JobStage,
  MaterialBatch,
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
import { StageTimeline } from "@/components/StageTimeline"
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
import { formatDate, formatDateTime, formatDuration, formatHours, formatRate, titleCase } from "@/lib/format"
import { Search } from "lucide-react"

function StageHistory({
  stages,
  sequence,
}: {
  stages: StageLog[]
  sequence?: JobStage[]
}) {
  if (stages.length === 0) {
    return <p className="text-sm text-muted-foreground">No stage actions recorded yet.</p>
  }
  const planById = new Map(
    (sequence ?? []).map((row) => [Number(row.stageId), Number(row.plannedHours) || 0])
  )
  return (
    <ol className="space-y-3">
      {stages.map((log) => {
        const planned = log.stage?.id ? planById.get(log.stage.id) ?? 0 : 0
        const start = log.startedAt ? new Date(log.startedAt).getTime() : NaN
        const end = log.completedAt ? new Date(log.completedAt).getTime() : NaN
        const elapsed =
          Number.isFinite(start) && Number.isFinite(end) && end >= start ? end - start : null
        const overMs = elapsed !== null && planned > 0 ? elapsed - planned * 3_600_000 : null
        return (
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
              {log.stage?.workstation?.name ? ` · ${log.stage.workstation.name}` : ""}
            </p>
            {(planned > 0 || elapsed !== null) && (
              <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
                {planned > 0 && (
                  <span className="text-muted-foreground">Planned {formatHours(planned)}</span>
                )}
                {elapsed !== null && <span>Actual {formatDuration(elapsed)}</span>}
                {overMs !== null && (
                  <span
                    className={
                      overMs > 0
                        ? "font-medium text-red-600"
                        : "font-medium text-emerald-600"
                    }
                  >
                    {overMs > 0 ? `+${formatDuration(overMs)} over` : "On time"}
                  </span>
                )}
              </p>
            )}
            {log.failReason && (
              <p className="mt-1 text-sm text-red-700 dark:text-red-300">
                {log.failReason.name}
                {log.failNote ? ` — ${log.failNote}` : ""}
              </p>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function TracePage() {
  const [searchParams] = useSearchParams()
  const [jobNo, setJobNo] = useState(searchParams.get("job") ?? "")
  const [batchId, setBatchId] = useState("")
  const [batches, setBatches] = useState<MaterialBatch[]>([])
  const [batchLimit, setBatchLimit] = useState(20)
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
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
  }, [])

  useEffect(() => {
    resourcesApi
      .batches()
      .then((result) => setBatches(result.data))
      .catch(() => setBatches([]))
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

  const searchBatch = (value: string) => {
    setBatchId(value)
    if (!value) return
    run(async () => setBatchResult(await traceApi.batch(value, { page: 1, limit: batchLimit })))
  }

  const goToBatchPage = (target: number) => {
    if (!batchResult) return
    run(async () =>
      setBatchResult(
        await traceApi.batch(batchResult.batch.id, { page: target, limit: batchLimit })
      )
    )
  }

  const changeBatchLimit = (value: string) => {
    const next = Number(value)
    setBatchLimit(next)
    if (!batchResult) return
    run(async () =>
      setBatchResult(
        await traceApi.batch(batchResult.batch.id, { page: 1, limit: next })
      )
    )
  }

  const searchSupplier = (value: string) => {
    setSupplierId(value)
    if (!value) return
    run(async () => setSupplierResult(await traceApi.supplier(Number(value))))
  }

  const stageResults = (jobResult?.stages ?? []).reduce<Record<number, "pass" | "fail">>(
    (acc, log) => {
      const stageId = log.stage?.id
      if (!stageId) return acc
      if (log.result === "fail") acc[stageId] = "fail"
      else if (!acc[stageId]) acc[stageId] = "pass"
      return acc
    },
    {}
  )
  const orderedStages = useMemo(() => {
    const sequence = jobResult?.job.stageSequence
    if (!sequence || sequence.length === 0) return []
    return [...sequence]
      .sort((a, b) => a.orderNo - b.orderNo)
      .map((row) => ({ ...row.stage, orderNo: row.orderNo }))
  }, [jobResult])
  const completedStageIds = new Set(Object.keys(stageResults).map(Number))
  const completedStages = orderedStages.filter((stage) => completedStageIds.has(stage.id))
  const progressPercent =
    orderedStages.length === 0
      ? 0
      : Math.round((completedStages.length / orderedStages.length) * 100)
  const currentStageId =
    jobResult?.job.status === "in_progress" ? jobResult.job.currentStage?.id : undefined

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Traceability</h1>
        <p className="text-sm text-muted-foreground">
          Find the supplier behind a failed die, or see every job made from a raw material.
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
          <TabsTrigger value="batch">By raw material</TabsTrigger>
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
                    {jobResult.job.section?.reference?.referenceNo
                      ? `${jobResult.job.section.reference.referenceNo} / ${
                          jobResult.job.section.sectionNo
                        }${jobResult.job.dieNo ? ` · D${jobResult.job.dieNo}` : ""} · `
                      : ""}
                    {jobResult.job.dieType?.name} · {jobResult.job.plant?.name} ·{" "}
                    {formatDate(jobResult.job.createdAt)}
                    {jobResult.job.hardness
                      ? ` · Hardness ${jobResult.job.hardness}`
                      : ""}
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
                    <p className="text-xs text-muted-foreground uppercase">Raw material</p>
                    <p className="font-medium">{jobResult.batch?.materialType ?? "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Current stage</p>
                    <p className="flex items-center gap-2 font-medium">
                      {jobResult.job.status === "in_progress" ? (
                        <>
                          <span className="relative flex size-2.5 shrink-0">
                            <span className="absolute inline-flex size-full rounded-full bg-blue-500 opacity-60 motion-safe:animate-ping" />
                            <span className="relative inline-flex size-2.5 rounded-full bg-blue-500" />
                          </span>
                          <span>{jobResult.job.currentStage?.name ?? "—"}</span>
                        </>
                      ) : (
                        "Finished"
                      )}
                    </p>
                  </div>
                  <div className="space-y-4 border-t pt-4 sm:col-span-2 lg:col-span-4">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {completedStages.length} of {orderedStages.length} stages complete
                      </span>
                      <span>{progressPercent}%</span>
                    </div>
                    <StageTimeline
                      stages={orderedStages}
                      results={stageResults}
                      currentStageId={currentStageId}
                      plain
                    />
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
                  <StageHistory
                    stages={jobResult.stages}
                    sequence={jobResult.job.stageSequence}
                  />
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="batch" className="space-y-4">
          <Card>
            <CardContent className="pt-6">
              <div className="max-w-md space-y-2">
                <Label>Raw material</Label>
                <Select value={batchId} onValueChange={searchBatch}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a raw material" />
                  </SelectTrigger>
                  <SelectContent>
                    {batches.map((batch) => (
                      <SelectItem key={batch.id} value={String(batch.id)}>
                        {batch.materialType}
                        {batch.supplier?.name ? ` · ${batch.supplier.name}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {batchResult && !loading && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>
                    {batchResult.batch.materialType} · {batchResult.supplier?.name}
                  </CardTitle>
                  <CardDescription>
                    {batchResult.summary.total === 1
                      ? "1 job made from this raw material"
                      : `${batchResult.summary.total} jobs made from this raw material`}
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
                  <CardTitle>Jobs from this raw material</CardTitle>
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

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
                    <span>
                      Page {batchResult.meta.page} of {batchResult.meta.totalPages || 1} ·{" "}
                      {batchResult.meta.total} jobs
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs">Per page</span>
                      <Select
                        value={String(batchLimit)}
                        onValueChange={changeBatchLimit}
                      >
                        <SelectTrigger className="h-8 w-20">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="20">20</SelectItem>
                          <SelectItem value="50">50</SelectItem>
                          <SelectItem value="100">100</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={batchResult.meta.page <= 1 || loading}
                        onClick={() => goToBatchPage(batchResult.meta.page - 1)}
                      >
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          batchResult.meta.page >= batchResult.meta.totalPages || loading
                        }
                        onClick={() => goToBatchPage(batchResult.meta.page + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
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
                  {supplierResult.total} raw materials
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Raw material</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Finished</TableHead>
                      <TableHead className="text-right">Failed</TableHead>
                      <TableHead className="text-right">Failure rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supplierResult.batches.map((batch) => (
                      <TableRow key={batch.id}>
                        <TableCell className="font-medium">{batch.materialType}</TableCell>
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
