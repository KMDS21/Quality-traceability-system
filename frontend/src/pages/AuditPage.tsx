import { useEffect, useState } from "react"
import { auditApi } from "@/api/endpoints"
import { apiError } from "@/api/client"
import type { AuditLog, ListMeta } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { DataTable } from "@/components/ui/data-table"
import { formatDateTime, titleCase } from "@/lib/format"

export function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [meta, setMeta] = useState<ListMeta | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    auditApi
      .list({ page, limit: 20 })
      .then((result) => {
        if (!active) return
        setLogs(result.data)
        setMeta(result.meta)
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
  }, [page])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
        <p className="text-sm text-muted-foreground">
          Every create, update and stage action, with the user and time.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>Newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <DataTable<AuditLog>
              rows={logs}
              rowKey={(log) => log.id}
              columns={[
                {
                  key: "user",
                  header: "User",
                  title: true,
                  cell: (log) => (
                    <>
                      <p>{log.user?.name ?? "System"}</p>
                      <p className="text-xs font-normal text-muted-foreground">
                        {log.user?.email}
                      </p>
                    </>
                  ),
                },
                {
                  key: "when",
                  header: "When",
                  cell: (log) => (
                    <span className="whitespace-nowrap text-sm">
                      {formatDateTime(log.createdAt)}
                    </span>
                  ),
                },
                {
                  key: "action",
                  header: "Action",
                  cell: (log) => titleCase(log.action),
                },
                {
                  key: "entity",
                  header: "Entity",
                  cell: (log) => (
                    <>
                      {titleCase(log.entity)}
                      {log.entityId ? ` #${log.entityId}` : ""}
                    </>
                  ),
                },
                {
                  key: "change",
                  header: "Change",
                  desktopOnly: true,
                  headClassName: "hidden lg:table-cell",
                  className:
                    "hidden max-w-md truncate text-xs text-muted-foreground lg:table-cell",
                  cell: (log) => (log.newValue ? JSON.stringify(log.newValue) : "—"),
                },
              ]}
            />
          )}

          {meta && meta.totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                Page {meta.page} of {meta.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= meta.totalPages}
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
