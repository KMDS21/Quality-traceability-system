import { useEffect, useState } from "react"
import { jobsApi, reportsApi, resourcesApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type {
  BatchFailure,
  Job,
  ProcessStage,
  ReasonFailure,
  StageFailure,
  SupplierFailure,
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
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate, formatRate } from "@/lib/format"
import type { FailureSection } from "@/lib/pdf/failureReport"
import { CalendarRange, Download, Loader2 } from "lucide-react"
import { toast } from "sonner"

function rateClass(rate: number | null) {
  if (rate === null) return "text-muted-foreground"
  if (rate >= 30) return "text-red-600 font-semibold"
  if (rate >= 15) return "text-amber-600 font-semibold"
  return "text-emerald-600 font-semibold"
}

function SectionPdfButton({
  onClick,
  busy,
  disabled,
}: {
  onClick: () => void
  busy: boolean
  disabled?: boolean
}) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={busy || disabled}>
      {busy ? (
        <Loader2 className="size-4 animate-spin sm:mr-1.5" />
      ) : (
        <Download className="size-4 sm:mr-1.5" />
      )}
      <span className="hidden sm:inline">{busy ? "Creating…" : "PDF"}</span>
    </Button>
  )
}

function ReportCardHeader({
  title,
  description,
  onExport,
  busy,
  disabled,
}: {
  title: string
  description: string
  onExport: () => void
  busy: boolean
  disabled?: boolean
}) {
  return (
    <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
      <div className="space-y-1.5">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
      <SectionPdfButton onClick={onExport} busy={busy} disabled={disabled} />
    </CardHeader>
  )
}

export function ReportsPage() {
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [suppliers, setSuppliers] = useState<SupplierFailure[]>([])
  const [batches, setBatches] = useState<BatchFailure[]>([])
  const [stages, setStages] = useState<StageFailure[]>([])
  const [reasons, setReasons] = useState<ReasonFailure[]>([])
  const [failedJobs, setFailedJobs] = useState<Job[]>([])
  const [processStages, setProcessStages] = useState<ProcessStage[]>([])
  const [exportingId, setExportingId] = useState<number | null>(null)
  const [exportingSection, setExportingSection] = useState<FailureSection | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    const params = { from: from || undefined, to: to || undefined }

    Promise.all([
      reportsApi.supplierFailure(params),
      reportsApi.batchFailure(params),
      reportsApi.stageFailure(params),
      reportsApi.reasons(params),
      jobsApi.list({ ...params, status: "failed", page: 1, limit: 100 }),
      resourcesApi.stages(),
    ])
      .then(([supplierRows, batchRows, stageRows, reasonRows, failed, stageList]) => {
        if (!active) return
        setSuppliers(supplierRows)
        setBatches(batchRows)
        setStages(stageRows)
        setReasons(reasonRows)
        setFailedJobs(failed.data)
        setProcessStages(stageList)
      })
      .catch((caught) => {
        if (active) setError(apiError(caught))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [from, to])

  const exportSection = async (section: FailureSection) => {
    setExportingSection(section)
    try {
      const { downloadFailureReport } = await import("@/lib/pdf/failureReport")
      const rows =
        section === "supplier"
          ? suppliers
          : section === "stage"
            ? stages
            : section === "reason"
              ? reasons
              : section === "failed"
                ? failedJobs
                : batches
      downloadFailureReport(section, rows, { from: from || undefined, to: to || undefined })
      toast.success("Report downloaded")
    } catch {
      toast.error("Could not create the PDF")
    } finally {
      setExportingSection(null)
    }
  }

  const exportFailure = async (jobId: number) => {
    setExportingId(jobId)
    try {
      const job = await jobsApi.get(jobId)
      const { downloadJobReport } = await import("@/lib/pdf/jobReport")
      downloadJobReport(job, processStages)
      toast.success(`${job.jobNo} PDF downloaded`)
    } catch {
      toast.error("Could not create the PDF")
    } finally {
      setExportingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Failure rate = failed ÷ (completed + failed). In-progress jobs are excluded and counts
          are always shown.
        </p>
      </div>

      <Card className="border-primary/25 bg-primary/[0.04] shadow-sm">
        <CardContent className="flex flex-wrap items-center gap-4 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
              <CalendarRange className="size-5" />
            </span>
            <div className="leading-tight">
              <p className="text-base font-semibold">Filter period</p>
              <p className="text-xs text-muted-foreground">
                {from && to
                  ? `${formatDate(from)} → ${formatDate(to)}`
                  : from
                    ? `From ${formatDate(from)}`
                    : to
                      ? `Up to ${formatDate(to)}`
                      : "All dates · no filter applied"}
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-wrap items-end justify-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="from" className="text-xs font-medium">
                From
              </Label>
              <Input
                id="from"
                type="date"
                className="h-10 w-40 bg-background"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="to" className="text-xs font-medium">
                To
              </Label>
              <Input
                id="to"
                type="date"
                className="h-10 w-40 bg-background"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </div>
            {(from || to) && (
              <Button
                variant="ghost"
                className="h-10"
                onClick={() => {
                  setFrom("")
                  setTo("")
                }}
              >
                Clear
              </Button>
            )}
          </div>

          <p className="w-full text-xs text-muted-foreground">
            Applies to every card below and to the PDF exports. Job reports and raw material figures
            use the job creation date; stage and reason figures use the stage completion date.
            Imported dies are never included.
          </p>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="grid gap-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <div className="grid gap-6">
          <Card>
            <ReportCardHeader
              title="Failure rate by supplier"
              description="The comparison the factory bought this system for."
              busy={exportingSection === "supplier"}
              onExport={() => exportSection("supplier")}
            />
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Supplier</TableHead>
                    <TableHead className="text-right">Finished</TableHead>
                    <TableHead className="text-right">Failed</TableHead>
                    <TableHead className="text-right">In progress</TableHead>
                    <TableHead className="text-right">Failure rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suppliers.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.name}</TableCell>
                      <TableCell className="text-right">{row.finished_jobs}</TableCell>
                      <TableCell className="text-right">{row.failed_jobs}</TableCell>
                      <TableCell className="text-right">{row.in_progress_jobs}</TableCell>
                      <TableCell className={`text-right ${rateClass(row.failure_rate)}`}>
                        {formatRate(row.failure_rate)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <ReportCardHeader
                title="Failures by stage"
                description="Which step fails most often."
                busy={exportingSection === "stage"}
                onExport={() => exportSection("stage")}
              />
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Stage</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                      <TableHead className="text-right">Failed</TableHead>
                      <TableHead className="text-right">Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stages.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="text-right">{row.total_actions}</TableCell>
                        <TableCell className="text-right">{row.failed_actions}</TableCell>
                        <TableCell className={`text-right ${rateClass(row.failure_rate)}`}>
                          {formatRate(row.failure_rate)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <ReportCardHeader
                title="Failures by reason"
                description="What the failures are attributed to."
                busy={exportingSection === "reason"}
                onExport={() => exportSection("reason")}
              />
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reason</TableHead>
                      <TableHead className="text-right">Failures</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reasons.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={row.failures > 0 ? "default" : "secondary"}>
                            {row.failures}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          <Card>
            <ReportCardHeader
              title="Failure rate by raw material"
              description="Raw materials with the highest failure rate first."
              busy={exportingSection === "batch"}
              onExport={() => exportSection("batch")}
            />
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Raw material</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Finished</TableHead>
                    <TableHead className="text-right">Failed</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batches.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.material_type}</TableCell>
                      <TableCell>{row.supplier_name}</TableCell>
                      <TableCell className="capitalize">{row.status}</TableCell>
                      <TableCell className="text-right">{row.finished_jobs}</TableCell>
                      <TableCell className="text-right">{row.failed_jobs}</TableCell>
                      <TableCell className={`text-right ${rateClass(row.failure_rate)}`}>
                        {formatRate(row.failure_rate)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <ReportCardHeader
              title="Failed jobs"
              description="Download the whole register, or one full traceability report per job."
              busy={exportingSection === "failed"}
              onExport={() => exportSection("failed")}
              disabled={failedJobs.length === 0}
            />
            <CardContent>
              {failedJobs.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No failed jobs in this range.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Job</TableHead>
                      <TableHead>Raw material</TableHead>
                      <TableHead className="hidden sm:table-cell">Supplier</TableHead>
                      <TableHead className="hidden md:table-cell">Created</TableHead>
                      <TableHead className="text-right">Report</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {failedJobs.map((job) => (
                      <TableRow key={job.id}>
                        <TableCell className="font-medium">{job.jobNo}</TableCell>
                        <TableCell>{job.batch?.materialType ?? "—"}</TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {job.batch?.supplier?.name ?? "—"}
                        </TableCell>
                        <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                          {formatDate(job.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={exportingId === job.id}
                            onClick={() => exportFailure(job.id)}
                          >
                            {exportingId === job.id ? (
                              <Loader2 className="size-4 animate-spin sm:mr-1.5" />
                            ) : (
                              <Download className="size-4 sm:mr-1.5" />
                            )}
                            <span className="hidden sm:inline">
                              {exportingId === job.id ? "Creating…" : "PDF"}
                            </span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
