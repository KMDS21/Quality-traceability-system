import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { reportsApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type { DashboardData } from "@/api/types"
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
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StatusBadge } from "@/components/StatusBadge"
import { formatDateTime, formatRate } from "@/lib/format"

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    reportsApi
      .dashboard()
      .then((result) => {
        if (active) setData(result)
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
  }, [])

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }

  if (!data) return null

  const finished = data.jobs.completed + data.jobs.failed
  const failureRate = finished === 0 ? null : Math.round((data.jobs.failed / finished) * 1000) / 10

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Live view of the production line, waiting jobs and recent failures.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>In progress</CardDescription>
            <CardTitle className="text-3xl">{data.jobs.inProgress}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Jobs moving through the stages
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed</CardDescription>
            <CardTitle className="text-3xl">{data.jobs.completed}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Passed every stage</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Failed</CardDescription>
            <CardTitle className="text-3xl">{data.jobs.failed}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Stopped at a failed stage</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Failure rate</CardDescription>
            <CardTitle className="text-3xl">{formatRate(failureRate)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {data.jobs.failed} failed of {finished} finished jobs
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Waiting at each stage</CardTitle>
            <CardDescription>In-progress jobs by current stage.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-right">Jobs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.waiting.map((row) => (
                  <TableRow key={row.stage_id}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={row.jobs > 0 ? "default" : "secondary"}>{row.jobs}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>Recent failures</CardTitle>
              <CardDescription>The latest jobs that ended as Failed.</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
              <Link to="/jobs?status=failed">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentFailures.length === 0 && (
              <p className="text-sm text-muted-foreground">No failures recorded yet.</p>
            )}
            {data.recentFailures.map((job) => (
              <Link
                key={job.id}
                to={`/jobs/${job.id}`}
                className="flex flex-col gap-2 rounded-md border p-3 transition-colors hover:bg-muted sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium">{job.jobNo}</p>
                  <p className="text-xs text-muted-foreground">
                    {job.batch?.supplier?.name} · {job.batch?.materialType}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 sm:block sm:text-right">
                  <StatusBadge status={job.status} />
                  <p className="text-xs text-muted-foreground sm:mt-1">
                    {formatDateTime(job.finishedAt)}
                  </p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active raw materials</CardDescription>
            <CardTitle className="text-2xl">{data.activeBatches}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Available to select for new jobs
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Imported dies</CardDescription>
            <CardTitle className="text-2xl">{data.importedDies}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Kept outside production analytics
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
