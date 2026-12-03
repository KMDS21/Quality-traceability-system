import { useCallback, useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { jobsApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type { Job, ListMeta } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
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
import { DataTable } from "@/components/ui/data-table"
import { StatusBadge } from "@/components/StatusBadge"
import { PulseDot } from "@/components/PulseDot"
import { formatDate, titleCase } from "@/lib/format"
import { Eye, Plus } from "lucide-react"

export function JobsPage() {
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState(searchParams.get("status") ?? "all")
  const [search, setSearch] = useState(searchParams.get("search") ?? "")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [jobs, setJobs] = useState<Job[]>([])
  const [meta, setMeta] = useState<ListMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
          <p className="text-sm text-muted-foreground">
            Every die job, grouped under its reference and section.
          </p>
        </div>
        <Button size="lg" className="w-full gap-2 shadow-sm sm:w-auto" asChild>
          <Link to="/sections?new=1">
            <Plus className="size-4" />
            New section
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
            <div className="space-y-1 sm:min-w-48 sm:flex-1">
              <Label htmlFor="search" className="text-xs text-muted-foreground">
                Search job, reference, section or rack
              </Label>
              <Input
                id="search"
                value={search}
                onChange={(event) => {
                  setPage(1)
                  setSearch(event.target.value)
                }}
                placeholder="REF-2026-014, S-01 or R-12"
              />
            </div>
            <div className="space-y-1 sm:w-44">
              <Label className="text-xs text-muted-foreground">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => {
                  setPage(1)
                  setStatus(value)
                }}
              >
                <SelectTrigger className="w-full">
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
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No jobs match these filters.
            </p>
          ) : (
            <DataTable<Job>
              rows={jobs}
              rowKey={(job) => job.id}
              columns={[
                {
                  key: "job",
                  header: "Job",
                  title: true,
                  cell: (job) => (
                    <Link
                      to={`/jobs/${job.id}`}
                      className="font-medium hover:underline"
                    >
                      {job.jobNo}
                    </Link>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  trailing: true,
                  cell: (job) => <StatusBadge status={job.status} />,
                },
                {
                  key: "material",
                  header: "Raw material / supplier",
                  mobileLabel: "Raw material",
                  cell: (job) => (
                    <>
                      <p className="text-sm">{job.batch?.materialType}</p>
                      <p className="text-xs text-muted-foreground">
                        {job.batch?.supplier?.name}
                      </p>
                    </>
                  ),
                },
                {
                  key: "dieType",
                  header: "Die type",
                  headClassName: "hidden lg:table-cell",
                  className: "hidden lg:table-cell",
                  cell: (job) => (
                    <>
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
                    </>
                  ),
                },
                {
                  key: "rack",
                  header: "Rack",
                  headClassName: "hidden xl:table-cell",
                  className: "hidden xl:table-cell",
                  cell: (job) =>
                    job.section?.rackNo ? (
                      <Badge variant="outline">{job.section.rackNo}</Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    ),
                },
                {
                  key: "stage",
                  header: "Current stage",
                  headClassName: "hidden lg:table-cell",
                  className: "hidden lg:table-cell",
                  cell: (job) =>
                    job.status === "in_progress" && job.currentStage ? (
                      <span className="flex items-center gap-2">
                        <PulseDot className="text-primary" size="size-2" />
                        <span className="font-medium">{job.currentStage.name}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {job.currentStage?.name ?? "—"}
                      </span>
                    ),
                },
                {
                  key: "created",
                  header: "Created",
                  headClassName: "hidden sm:table-cell",
                  className: "hidden text-sm text-muted-foreground sm:table-cell",
                  cell: (job) => formatDate(job.createdAt),
                },
                {
                  key: "actions",
                  header: "Actions",
                  actions: true,
                  headClassName: "text-right",
                  className: "text-right",
                  cell: (job) => (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/jobs/${job.id}`}>
                          <Eye className="size-4 md:mr-0" />
                          <span className="md:hidden">View details</span>
                        </Link>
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
