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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/StatusBadge"
import { formatDateTime, titleCase } from "@/lib/format"
import { CheckCircle2, Circle, Clock, Download, ExternalLink, Loader2, XCircle } from "lucide-react"
import { toast } from "sonner"

function latestLog(logs: StageLog[] | undefined, stageId: number): StageLog | undefined {
  if (!logs) return undefined
  return logs
    .filter((log) => log.stage?.id === stageId)
    .sort((a, b) => b.attemptNo - a.attemptNo)[0]
}

export function JobDetailPage() {
  const { id } = useParams()
  const [job, setJob] = useState<Job | null>(null)
  const [stages, setStages] = useState<ProcessStage[]>([])
  const [reasons, setReasons] = useState<FailReason[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acting, setActing] = useState(false)
  const [confirmPass, setConfirmPass] = useState(false)
  const [failOpen, setFailOpen] = useState(false)
  const [failReasonId, setFailReasonId] = useState("")
  const [failNote, setFailNote] = useState("")
  const [exporting, setExporting] = useState(false)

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
    Promise.all([resourcesApi.stages(), resourcesApi.failReasons()])
      .then(([stageList, reasonList]) => {
        setStages(stageList)
        setReasons(reasonList)
      })
      .catch(() => {
        setStages([])
        setReasons([])
      })
  }, [load])

  const orderedStages = useMemo(
    () => [...stages].sort((a, b) => a.orderNo - b.orderNo),
    [stages]
  )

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

  const act = async (result: "pass" | "fail") => {
    if (!job) return
    setActing(true)
    try {
      const updated = await jobsApi.act(job.id, {
        result,
        failReasonId: result === "fail" ? Number(failReasonId) : null,
        note: result === "fail" ? failNote || null : null,
      })
      setJob(updated)
      setConfirmPass(false)
      setFailOpen(false)
      setFailReasonId("")
      setFailNote("")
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{job.jobNo}</h1>
            <StatusBadge status={job.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {job.dieType?.name} · {job.plant?.name} · created by {job.creator?.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/jobs">All jobs</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to={`/trace?job=${encodeURIComponent(job.jobNo)}`}>
              <ExternalLink className="mr-2 size-4" />
              Trace
            </Link>
          </Button>
          <Button onClick={handleExport} disabled={exporting}>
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
          <CardTitle>Material origin</CardTitle>
          <CardDescription>The chain that answers which supplier was involved.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase">Supplier</p>
            <p className="font-medium">{job.batch?.supplier?.name ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase">Batch</p>
            <p className="font-medium">{job.batch?.batchNo ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase">Material</p>
            <p className="font-medium">{job.batch?.materialType ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase">Batch status</p>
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
          {orderedStages.map((stage) => {
            const log = latestLog(job.logs, stage.id)
            const isCurrent = currentId === stage.id

            return (
              <div
                key={stage.id}
                className={`rounded-lg border p-4 ${
                  isCurrent ? "border-primary bg-primary/5" : "bg-card"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {log?.result === "fail" ? (
                      <XCircle className="mt-0.5 size-5 text-red-600" />
                    ) : log?.result === "pass" ? (
                      <CheckCircle2 className="mt-0.5 size-5 text-emerald-600" />
                    ) : isCurrent ? (
                      <Clock className="mt-0.5 size-5 text-amber-600 motion-safe:animate-pulse" />
                    ) : (
                      <Circle className="mt-0.5 size-5 text-muted-foreground" />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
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
                    </div>
                  </div>

                  {isCurrent && (
                    <div className="flex gap-2">
                      <Button
                        size="lg"
                        className="min-w-28 bg-emerald-600 hover:bg-emerald-700"
                        onClick={() => setConfirmPass(true)}
                        disabled={acting}
                      >
                        Pass
                      </Button>
                      <Button
                        size="lg"
                        variant="destructive"
                        className="min-w-28"
                        onClick={() => setFailOpen(true)}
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
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={acting}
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
    </div>
  )
}
