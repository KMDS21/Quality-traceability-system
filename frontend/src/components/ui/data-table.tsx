import { Fragment } from "react"
import type { ReactNode } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export interface DataColumn<T> {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  /** Rendered as the heading of the card on small screens. */
  title?: boolean
  /** Shown next to the title on small screens, without a label. */
  trailing?: boolean
  /** Kept in the table but left out of the card on small screens. */
  desktopOnly?: boolean
  /** Rendered as the action row at the bottom of the card. */
  actions?: boolean
  /** Label used on small screens; defaults to a string header. */
  mobileLabel?: string
  className?: string
  headClassName?: string
}

interface DataTableProps<T> {
  rows: T[]
  columns: DataColumn<T>[]
  rowKey: (row: T) => string | number
  className?: string
  rowClassName?: string
}

/**
 * Renders a regular table from `md` up, and the same rows as stacked cards on
 * phones so nothing has to be read by scrolling sideways.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  className,
  rowClassName,
}: DataTableProps<T>) {
  const cardColumns = columns.filter((column) => !column.desktopOnly)
  const titleColumn =
    cardColumns.find((column) => column.title) ??
    cardColumns.find((column) => !column.actions && !column.trailing)
  const trailing = cardColumns.filter((column) => column.trailing)
  const details = cardColumns.filter(
    (column) => column !== titleColumn && !column.trailing && !column.actions
  )
  const actions = cardColumns.filter((column) => column.actions)

  return (
    <>
      <div className="hidden md:block">
        <Table className={className}>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.key} className={column.headClassName}>
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)} className={rowClassName}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={column.className}>
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            className="rounded-lg border bg-card p-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 text-sm font-medium">
                {titleColumn?.cell(row)}
              </div>
              {trailing.length > 0 && (
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                  {trailing.map((column) => (
                    <Fragment key={column.key}>{column.cell(row)}</Fragment>
                  ))}
                </div>
              )}
            </div>

            {details.length > 0 && (
              <dl className="mt-3 space-y-2 text-sm">
                {details.map((column) => (
                  <div
                    key={column.key}
                    className="flex items-start justify-between gap-3"
                  >
                    <dt className="shrink-0 text-xs text-muted-foreground">
                      {column.mobileLabel ??
                        (typeof column.header === "string" ? column.header : "")}
                    </dt>
                    <dd className="min-w-0 text-right">{column.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            )}

            {actions.length > 0 && (
              <div className="mt-3 border-t pt-3 [&>div]:flex [&>div]:w-full [&>div]:flex-wrap [&>div]:justify-start [&>div]:gap-2 [&_a]:min-h-9 [&_a]:flex-1 [&_a]:justify-center [&_button]:min-h-9 [&_button]:flex-1 [&_button]:justify-center">
                {actions.map((column) => (
                  <Fragment key={column.key}>{column.cell(row)}</Fragment>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
