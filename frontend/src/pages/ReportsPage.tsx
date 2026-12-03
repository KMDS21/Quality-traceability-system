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
import { DataTable } from "@/components/ui/data-table"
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
      <span>{busy ? "Creating…" : "PDF"}</span>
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
      <div className="min-w-0 space-y-1.5">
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
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:flex-wrap sm:items-center">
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

          <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:flex-1 sm:flex-wrap sm:items-end sm:justify-end">
            <div className="space-y-1">
              <Label htmlFor="from" className="text-xs font-medium">
                From
              </Label>
              <Input
                id="from"
                type="date"
                className="h-10 w-full bg-background sm:w-40"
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
                className="h-10 w-full bg-background sm:w-40"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </div>
            {(from || to) && (
              <Button
                variant="ghost"
                className="col-span-2 h-10 sm:col-span-1"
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
              <DataTable
                rows={suppliers}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: "supplier",
                    header: "Supplier",
                    title: true,
                    cell: (row) => row.name,
                  },
                  {
                    key: "finished",
                    header: "Finished",
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => row.finished_jobs,
                  },
                  {
                    key: "failed",
                    header: "Failed",
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => row.failed_jobs,
                  },
                  {
                    key: "inProgress",
                    header: "In progress",
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => row.in_progress_jobs,
                  },
                  {
                    key: "rate",
                    header: "Failure rate",
                    trailing: true,
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => (
                      <span className={rateClass(row.failure_rate)}>
                        {formatRate(row.failure_rate)}
                      </span>
                    ),
                  },
                ]}
              />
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
                <DataTable
                  rows={stages}
                  rowKey={(row) => row.id}
                  columns={[
                    {
                      key: "stage",
                      header: "Stage",
                      title: true,
                      cell: (row) => row.name,
                    },
                    {
                      key: "actions",
                      header: "Actions",
                      headClassName: "text-right",
                      className: "text-right",
                      cell: (row) => row.total_actions,
                    },
                    {
                      key: "failed",
                      header: "Failed",
                      headClassName: "text-right",
                      className: "text-right",
                      cell: (row) => row.failed_actions,
                    },
                    {
                      key: "rate",
                      header: "Rate",
                      trailing: true,
                      headClassName: "text-right",
                      className: "text-right",
                      cell: (row) => (
                        <span className={rateClass(row.failure_rate)}>
                          {formatRate(row.failure_rate)}
                        </span>
                      ),
                    },
                  ]}
                />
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
                <DataTable
                  rows={reasons}
                  rowKey={(row) => row.id}
                  columns={[
                    {
                      key: "reason",
                      header: "Reason",
                      title: true,
                      cell: (row) => row.name,
                    },
                    {
                      key: "failures",
                      header: "Failures",
                      trailing: true,
                      headClassName: "text-right",
                      className: "text-right",
                      cell: (row) => (
                        <Badge variant={row.failures > 0 ? "default" : "secondary"}>
                          {row.failures}
                        </Badge>
                      ),
                    },
                  ]}
                />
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
              <DataTable
                rows={batches}
                rowKey={(row) => row.id}
                columns={[
                  {
                    key: "material",
                    header: "Raw material",
                    title: true,
                    cell: (row) => row.material_type,
                  },
                  {
                    key: "supplier",
                    header: "Supplier",
                    cell: (row) => row.supplier_name,
                  },
                  {
                    key: "status",
                    header: "Status",
                    cell: (row) => <span className="capitalize">{row.status}</span>,
                  },
                  {
                    key: "finished",
                    header: "Finished",
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => row.finished_jobs,
                  },
                  {
                    key: "failed",
                    header: "Failed",
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => row.failed_jobs,
                  },
                  {
                    key: "rate",
                    header: "Rate",
                    trailing: true,
                    headClassName: "text-right",
                    className: "text-right",
                    cell: (row) => (
                      <span className={rateClass(row.failure_rate)}>
                        {formatRate(row.failure_rate)}
                      </span>
                    ),
                  },
                ]}
              />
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
                <DataTable
                  rows={failedJobs}
                  rowKey={(job) => job.id}
                  columns={[
                    {
                      key: "job",
                      header: "Job",
                      title: true,
                      cell: (job) => job.jobNo,
                    },
                    {
                      key: "material",
                      header: "Raw material",
                      cell: (job) => job.batch?.materialType ?? "—",
                    },
                    {
                      key: "supplier",
                      header: "Supplier",
                      cell: (job) => job.batch?.supplier?.name ?? "—",
                    },
                    {
                      key: "created",
                      header: "Created",
                      headClassName: "hidden sm:table-cell",
                      className:
                        "hidden text-sm text-muted-foreground sm:table-cell",
                      cell: (job) => formatDate(job.createdAt),
                    },
                    {
                      key: "report",
                      header: "Report",
                      actions: true,
                      headClassName: "text-right",
                      className: "text-right",
                      cell: (job) => (
                        <div className="flex justify-end">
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
                            <span>
                              {exportingId === job.id ? "Creating…" : "PDF"}
                            </span>
                          </Button>
                        </div>
                      ),
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
