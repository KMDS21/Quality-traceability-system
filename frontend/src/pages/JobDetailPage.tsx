import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { jobsApi, resourcesApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type { FailReason, Job, ProcessStage, StageLog } from "@/api/types"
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { StageTimeline } from "@/components/StageTimeline"
import { StatusBadge } from "@/components/StatusBadge"
import { formatDateTime, formatDuration, formatHours, titleCase } from "@/lib/format"
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  Loader2,
  Lock,
  Pencil,
  X,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"

function latestLog(logs: StageLog[] | undefined, stageId: number): StageLog | undefined {
  if (!logs) return undefined
  return logs
    .filter((log) => log.stage?.id === stageId)
    .sort((a, b) => b.attemptNo - a.attemptNo)[0]
}

/** Date -> value for <input type="datetime-local"> in the browser's timezone. */
function toLocalInput(value?: string | Date | null): string {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = (part: number) => String(part).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}

function actualMs(log: StageLog | undefined): number | null {
  if (!log?.startedAt || !log?.completedAt) return null
  const start = new Date(log.startedAt).getTime()
  const end = new Date(log.completedAt).getTime()
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null
  return end - start
}

export function JobDetailPage() {
  const { id } = useParams()
  const [job, setJob] = useState<Job | null>(null)
  const [reasons, setReasons] = useState<FailReason[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acting, setActing] = useState(false)
  const [confirmPass, setConfirmPass] = useState(false)
  const [failOpen, setFailOpen] = useState(false)
  const [failReasonId, setFailReasonId] = useState("")
  const [failNote, setFailNote] = useState("")
  const [finishAt, setFinishAt] = useState("")
  const [hardness, setHardness] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const [exporting, setExporting] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editStageIds, setEditStageIds] = useState<number[]>([])
  const [editReason, setEditReason] = useState("")
  const [savingStages, setSavingStages] = useState(false)
  const [catalog, setCatalog] = useState<ProcessStage[]>([])

  const load = useCallback(() => {
    if (!id) return
    setLoading(true)
    setError(null)
    jobsApi
      .get(id)
      .then(setJob)
      .catch((caught) => setError(apiError(caught)))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    load()
    resourcesApi
      .failReasons()
      .then(setReasons)
      .catch(() => setReasons([]))
    resourcesApi
      .stages()
      .then(setCatalog)
      .catch(() => setCatalog([]))
  }, [load])

  const orderedStages = useMemo(() => {
    if (!job?.stageSequence?.length) return []
    return [...job.stageSequence]
      .sort((a, b) => a.orderNo - b.orderNo)
      .map((entry) => ({ ...entry.stage, orderNo: entry.orderNo, plannedHours: entry.plannedHours }))
  }, [job])

  const plannedTotalHours = useMemo(
    () => orderedStages.reduce((sum, stage) => sum + (Number(stage.plannedHours) || 0), 0),
    [orderedStages]
  )

  const stageResults = useMemo(() => {
    const results: Record<number, "pass" | "fail"> = {}
    ;(job?.logs ?? []).forEach((log) => {
      const stageId = log.stage?.id
      if (!stageId) return
      if (log.result === "fail") results[stageId] = "fail"
      else if (!results[stageId]) results[stageId] = "pass"
    })
    return results
  }, [job])

  const completedStages = useMemo(
    () => orderedStages.filter((stage) => stageResults[stage.id]),
    [orderedStages, stageResults]
  )

  const progressPercent =
    orderedStages.length === 0
      ? 0
      : Math.round((completedStages.length / orderedStages.length) * 100)

  const actualTotalMs = useMemo(() => {
    if (!job) return 0
    return orderedStages.reduce((sum, stage) => {
      const log = latestLog(job.logs, stage.id)
      return sum + (actualMs(log) ?? 0)
    }, 0)
  }, [job, orderedStages])

  const actualTotalHours = actualTotalMs / 3_600_000
  const totalVariance = actualTotalHours - plannedTotalHours

  // Keep the live timer of the current stage moving.
  useEffect(() => {
    if (job?.status !== "in_progress") return
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [job?.status])

  const sequenceRows = useMemo(
    () => [...(job?.stageSequence ?? [])].sort((a, b) => a.orderNo - b.orderNo),
    [job]
  )

  const lockedCount = useMemo(() => {
    const index = sequenceRows.findIndex(
      (row) => Number(row.stageId) === Number(job?.currentStage?.id)
    )
    return index === -1 ? sequenceRows.length : index + 1
  }, [sequenceRows, job?.currentStage?.id])

  const stageLookup = useMemo(() => {
    const map = new Map<number, ProcessStage>()
    catalog.forEach((stage) => map.set(stage.id, stage))
    sequenceRows.forEach((row) => map.set(Number(row.stageId), row.stage))
    return map
  }, [catalog, sequenceRows])

  const addableStages = useMemo(
    () =>
      catalog
        .filter((stage) => stage.isActive && !editStageIds.includes(stage.id))
        .sort((a, b) => a.orderNo - b.orderNo),
    [catalog, editStageIds]
  )

  const openEditStages = () => {
    setEditStageIds(sequenceRows.map((row) => Number(row.stageId)))
    setEditReason("")
    setEditOpen(true)
  }

  const moveEditStage = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (index < lockedCount || target < lockedCount || target >= editStageIds.length) return
    setEditStageIds((current) => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target]!, next[index]!]
      return next
    })
  }

  const saveEditStages = async () => {
    if (!job) return
    if (editReason.trim().length < 3) {
      toast.error("Give a reason for the change")
      return
    }
    setSavingStages(true)
    try {
      const updated = await jobsApi.updateStages(job.id, {
        stageIds: editStageIds,
        reason: editReason.trim(),
      })
      setJob(updated)
      setEditOpen(false)
      toast.success("Stage sequence updated")
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setSavingStages(false)
    }
  }

  const handleExport = async () => {
    if (!job) return
    setExporting(true)
    try {
      const { downloadJobReport } = await import("@/lib/pdf/jobReport")
      downloadJobReport(job, orderedStages)
      toast.success("PDF downloaded")
    } catch {
      toast.error("Could not create the PDF")
    } finally {
      setExporting(false)
    }
  }

  const openPass = () => {
    setFinishAt(toLocalInput(new Date()))
    setHardness("")
    setConfirmPass(true)
  }

  const openFail = () => {
    setFinishAt(toLocalInput(new Date()))
    setHardness("")
    setFailOpen(true)
  }

  const act = async (result: "pass" | "fail") => {
    if (!job) return
    setActing(true)
    try {
      const updated = await jobsApi.act(job.id, {
        result,
        failReasonId: result === "fail" ? Number(failReasonId) : null,
        note: result === "fail" ? failNote || null : null,
        completedAt: finishAt ? new Date(finishAt).toISOString() : undefined,
        hardness: result === "pass" ? hardness.trim() || undefined : undefined,
      })
      setJob(updated)
      setConfirmPass(false)
      setFailOpen(false)
      setFailReasonId("")
      setFailNote("")
      setFinishAt("")
      setHardness("")
      toast.success(result === "pass" ? "Stage passed" : "Job marked as failed")
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setActing(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{error ?? "Job not found"}</AlertDescription>
        </Alert>
        <Button variant="outline" asChild>
          <Link to="/jobs">Back to jobs</Link>
        </Button>
      </div>
    )
  }

  const currentId = job.status === "in_progress" ? job.currentStage?.id : undefined
  const isFinalStage =
    job.status === "in_progress" &&
    sequenceRows.length > 0 &&
    Number(sequenceRows[sequenceRows.length - 1]?.stageId) === Number(job.currentStage?.id)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{job.jobNo}</h1>
            <StatusBadge status={job.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {job.section?.reference?.referenceNo ? (
              <>
                <Link
                  to={`/sections/${job.section.id}`}
                  className="font-medium text-foreground hover:underline"
                >
                  {job.section.reference.referenceNo} / {job.section.sectionNo}
                </Link>
                {job.dieNo ? ` · D${job.dieNo}` : ""}
                {job.section.rackNo ? ` · Rack ${job.section.rackNo}` : ""} ·{" "}
              </>
            ) : null}
            {job.dieType?.name}
            {job.plateType ? ` · ${job.plateType.name}` : ""}
            {job.complexity && job.complexity !== "none" ? ` · ${titleCase(job.complexity)}` : ""}
            {job.plant ? ` · ${job.plant.name}` : ""} · created by {job.creator?.name}
          </p>
        </div>
        <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <Button variant="outline" className="w-full sm:w-auto" asChild>
            <Link to="/jobs">All jobs</Link>
          </Button>
          {job.status === "in_progress" && !job.templateId && (
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={openEditStages}
            >
              <Pencil className="mr-2 size-4" />
              Edit stages
            </Button>
          )}
          <Button
            className="w-full sm:w-auto"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Download className="mr-2 size-4" />
            )}
            {exporting ? "Creating…" : "Download PDF"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Progress</CardTitle>
          <CardDescription>
            {job.section?.reference?.referenceNo
              ? `${job.section.reference.referenceNo} / ${job.section.sectionNo}${
                  job.dieNo ? ` · D${job.dieNo}` : ""
                }${job.section.rackNo ? ` · Rack ${job.section.rackNo}` : ""} · `
              : ""}
            {completedStages.length} of {orderedStages.length} stages complete ·{" "}
            {progressPercent}%
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <StageTimeline
            stages={orderedStages}
            results={stageResults}
            currentStageId={currentId}
            plain
          />
          <Progress value={progressPercent} />
          <p className="text-xs text-muted-foreground">
            {completedStages.length > 0
              ? `Through ${completedStages[completedStages.length - 1]?.name}`
              : "No stage completed yet"}
            {job.status === "in_progress" && job.currentStage
              ? ` · current stage ${job.currentStage.name}`
              : ""}
            {job.status === "completed" && job.hardness
              ? ` · final hardness ${job.hardness}`
              : ""}
          </p>
        </CardContent>
      </Card>

      {job.section && (
        <Card>
          <CardHeader>
            <CardTitle>Reference & rack</CardTitle>
            <CardDescription>
              The main work and the shared storage place for this die.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground uppercase">Reference</p>
              <Link
                to={`/sections/${job.section.id}`}
                className="font-medium hover:underline"
              >
                {job.section.reference?.referenceNo ?? "—"}
              </Link>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Section</p>
              <p className="font-medium">{job.section.sectionNo}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Die</p>
              <p className="font-medium">{job.dieNo ? `D${job.dieNo}` : "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Rack</p>
              <p className="font-medium">{job.section.rackNo ?? "—"}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Raw material origin</CardTitle>
          <CardDescription>The chain that answers which supplier was involved.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase">Supplier</p>
            <p className="font-medium">{job.batch?.supplier?.name ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase">Raw material</p>
            <p className="font-medium">{job.batch?.materialType ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase">Raw material status</p>
            <Badge variant="outline" className="mt-1 capitalize">
              {job.batch?.status ?? "—"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Job description</CardTitle>
          <CardDescription>Notes captured when the job was created.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground uppercase">Description</p>
            <p className="whitespace-pre-line text-sm">
              {job.notes?.trim() ? job.notes : "No description was added."}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase">Created</p>
            <p className="text-sm font-medium">{formatDateTime(job.createdAt)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase">Created by</p>
            <p className="text-sm font-medium">{job.creator?.name ?? "—"}</p>
          </div>
          {job.hardness ? (
            <div>
              <p className="text-xs text-muted-foreground uppercase">Final hardness</p>
              <p className="text-sm font-medium">{job.hardness}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stage tracker</CardTitle>
          <CardDescription>
            {job.status === "in_progress"
              ? `Current stage: ${job.currentStage?.name ?? "—"}. Confirm every action before it is saved.`
              : `This job is ${titleCase(job.status)}. Saved stage logs cannot be edited.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 rounded-md border bg-muted/30 p-3 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground uppercase">Planned total</p>
              <p className="text-sm font-semibold">{formatHours(plannedTotalHours)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Actual so far</p>
              <p className="text-sm font-semibold">
                {actualTotalMs > 0 ? formatDuration(actualTotalMs) : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Variance</p>
              <p
                className={`text-sm font-semibold ${
                  totalVariance > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {actualTotalMs > 0 && plannedTotalHours > 0
                  ? totalVariance > 0
                    ? `+${formatDuration(totalVariance * 3_600_000)} over`
                    : "On time"
                  : "—"}
              </p>
            </div>
          </div>

          {orderedStages.map((stage) => {
            const log = latestLog(job.logs, stage.id)
            const isCurrent = currentId === stage.id
            const planned = Number(stage.plannedHours)
            const hasPlan =
              stage.plannedHours !== null &&
              stage.plannedHours !== undefined &&
              stage.plannedHours !== ""
            const elapsed = actualMs(log)
            const overMs =
              elapsed !== null && hasPlan ? elapsed - planned * 3_600_000 : null
            const liveMs =
              isCurrent && job.currentStageStartedAt
                ? Math.max(0, now - new Date(job.currentStageStartedAt).getTime())
                : null
            const liveOver = liveMs !== null && hasPlan && liveMs > planned * 3_600_000

            return (
              <div
                key={stage.id}
                className={`rounded-lg border p-4 ${
                  isCurrent ? "border-primary bg-primary/5" : "bg-card"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    {log?.result === "fail" ? (
                      <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" />
                    ) : log?.result === "pass" ? (
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                    ) : isCurrent ? (
                      <Clock className="mt-0.5 size-5 shrink-0 text-amber-600 motion-safe:animate-pulse" />
                    ) : (
                      <Circle className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">
                          {stage.orderNo}. {stage.name}
                        </p>
                        {isCurrent && (
                          <Badge className="gap-1.5">
                            <span className="relative flex size-1.5">
                              <span className="absolute inline-flex size-full rounded-full bg-primary-foreground opacity-60 motion-safe:animate-ping" />
                              <span className="relative inline-flex size-1.5 rounded-full bg-primary-foreground" />
                            </span>
                            Current
                          </Badge>
                        )}
                        {log && (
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
                        )}
                      </div>
                      {stage.workstation?.name && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {stage.workstation.name}
                          {stage.workstation.location ? ` · ${stage.workstation.location}` : ""}
                        </p>
                      )}
                      {log ? (
                        <div className="mt-1 space-y-1 text-xs text-muted-foreground">
                          <p>
                            {log.performer?.name} · {formatDateTime(log.completedAt)}
                            {log.attemptNo > 1 ? ` · attempt ${log.attemptNo}` : ""}
                          </p>
                          {log.failReason && (
                            <p className="text-red-700 dark:text-red-300">
                              Reason: {log.failReason.name}
                              {log.failNote ? ` — ${log.failNote}` : ""}
                            </p>
                          )}
                        </div>
                      ) : isCurrent ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Started {formatDateTime(job.currentStageStartedAt)}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">Not started</p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        {hasPlan && (
                          <span className="text-muted-foreground">
                            Planned {formatHours(planned)}
                          </span>
                        )}
                        {elapsed !== null && (
                          <span>Actual {formatDuration(elapsed)}</span>
                        )}
                        {overMs !== null && (
                          <span
                            className={
                              overMs > 0
                                ? "font-medium text-red-600"
                                : "font-medium text-emerald-600"
                            }
                          >
                            {overMs > 0
                              ? `+${formatDuration(overMs)} over`
                              : "On time"}
                          </span>
                        )}
                        {liveMs !== null && (
                          <span
                            className={
                              liveOver
                                ? "font-medium text-red-600"
                                : "text-muted-foreground"
                            }
                          >
                            Elapsed {formatDuration(liveMs)}
                            {hasPlan ? ` of ${formatHours(planned)}` : ""}
                            {liveOver ? " · over plan" : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isCurrent && (
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                      <Button
                        size="lg"
                        className="min-w-28 bg-emerald-600 hover:bg-emerald-700"
                        onClick={openPass}
                        disabled={acting}
                      >
                        Pass
                      </Button>
                      <Button
                        size="lg"
                        variant="destructive"
                        className="min-w-28"
                        onClick={openFail}
                        disabled={acting}
                      >
                        Fail
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <AlertDialog open={confirmPass} onOpenChange={setConfirmPass}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm pass</AlertDialogTitle>
            <AlertDialogDescription>
              Save a Pass for {job.currentStage?.name}? The job will move to the next stage
              and the log cannot be edited afterwards.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="pass-finish">Finished at</Label>
            <Input
              id="pass-finish"
              type="datetime-local"
              value={finishAt}
              min={toLocalInput(job.currentStageStartedAt)}
              max={toLocalInput(new Date())}
              onChange={(event) => setFinishAt(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Stage time is finish time minus the stage start.
            </p>
          </div>
          {isFinalStage && (
            <div className="space-y-2">
              <Label htmlFor="pass-hardness">Final hardness</Label>
              <Input
                id="pass-hardness"
                required
                value={hardness}
                onChange={(event) => setHardness(event.target.value)}
                placeholder="e.g. 58 HRC"
              />
              <p className="text-xs text-muted-foreground">
                Required to finish the job. It is saved on the final quality record.
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={acting || (isFinalStage && !hardness.trim())}
              onClick={(event) => {
                event.preventDefault()
                act("pass")
              }}
            >
              {acting ? "Saving…" : "Save pass"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={failOpen} onOpenChange={setFailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record a failure</DialogTitle>
            <DialogDescription>
              A reason is required. The job ends as Failed and later stages cannot be marked.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Fail reason</Label>
              <Select value={failReasonId} onValueChange={setFailReasonId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  {reasons.map((reason) => (
                    <SelectItem key={reason.id} value={String(reason.id)}>
                      {reason.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fail-note">Note (optional)</Label>
              <Textarea
                id="fail-note"
                value={failNote}
                onChange={(event) => setFailNote(event.target.value)}
                placeholder="What was observed?"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fail-finish">Finished at</Label>
              <Input
                id="fail-finish"
                type="datetime-local"
                value={finishAt}
                min={toLocalInput(job.currentStageStartedAt)}
                max={toLocalInput(new Date())}
                onChange={(event) => setFinishAt(event.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFailOpen(false)} disabled={acting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={acting || !failReasonId}
              onClick={() => act("fail")}
            >
              {acting ? "Saving…" : "Save failure"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit stage sequence</DialogTitle>
            <DialogDescription>
              Completed stages and the current stage are locked. Add, remove or reorder the
              stages still ahead. A reason is required and recorded in the audit log.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="overflow-hidden rounded-md border">
              {editStageIds.map((stageId, index) => {
                const stage = stageLookup.get(stageId)
                const locked = index < lockedCount
                const isCurrent = locked && index === lockedCount - 1
                return (
                  <div
                    key={`${stageId}-${index}`}
                    className={`flex items-center gap-2 border-b px-3 py-2 last:border-b-0 ${
                      locked ? "bg-muted/40" : "bg-background"
                    }`}
                  >
                    <span className="w-5 shrink-0 text-xs text-muted-foreground">
                      {index + 1}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {stage?.name ?? `Stage ${stageId}`}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {isCurrent
                          ? "Current stage · locked"
                          : locked
                            ? "Completed · locked"
                            : stage?.workstation?.name ?? "Upcoming"}
                      </p>
                    </div>
                    {locked ? (
                      <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          disabled={index <= lockedCount}
                          onClick={() => moveEditStage(index, -1)}
                          aria-label="Move up"
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          disabled={index >= editStageIds.length - 1}
                          onClick={() => moveEditStage(index, 1)}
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
                            setEditStageIds((current) =>
                              current.filter((_, position) => position !== index)
                            )
                          }
                          aria-label="Remove"
                        >
                          <X className="size-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                )
              })}
            </div>

            <Select
              value=""
              onValueChange={(value) =>
                setEditStageIds((current) => [...current, Number(value)])
              }
              disabled={addableStages.length === 0}
            >
              <SelectTrigger className="w-full">
                <span className="flex items-center gap-2 text-sm">
                  <Pencil className="size-4" />
                  {addableStages.length === 0
                    ? "All stages already in this job"
                    : "Add a stage"}
                </span>
              </SelectTrigger>
              <SelectContent position="popper" align="start" className="max-h-72">
                {addableStages.map((stage) => (
                  <SelectItem key={stage.id} value={String(stage.id)}>
                    {stage.orderNo}. {stage.name}
                    {stage.workstation ? ` · ${stage.workstation.name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="space-y-2">
              <Label htmlFor="stage-reason">Reason for change</Label>
              <Textarea
                id="stage-reason"
                rows={3}
                value={editReason}
                onChange={(event) => setEditReason(event.target.value)}
                placeholder="e.g. Heat treatment was left out by mistake"
              />
              <p className="text-xs text-muted-foreground">
                Recorded in the audit log with your name.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditOpen(false)}
              disabled={savingStages}
            >
              Cancel
            </Button>
            <Button
              onClick={saveEditStages}
              disabled={savingStages || editReason.trim().length < 3}
            >
              {savingStages ? "Saving..." : "Save sequence"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
