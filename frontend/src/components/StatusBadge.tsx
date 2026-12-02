import { Badge } from "@/components/ui/badge"
import type { JobStatus } from "@/api/types"
import { titleCase } from "@/lib/format"

const styles: Record<JobStatus, string> = {
  in_progress: "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200",
  completed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200",
  failed: "bg-red-100 text-red-900 dark:bg-red-900/30 dark:text-red-200",
}

export function StatusBadge({ status }: { status: JobStatus }) {
  return (
    <Badge variant="outline" className={styles[status] ?? ""}>
      {titleCase(status)}
    </Badge>
  )
}
