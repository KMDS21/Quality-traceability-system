import { jsPDF } from "jspdf"
import { autoTable } from "jspdf-autotable"
import type {
  BatchFailure,
  Job,
  ReasonFailure,
  StageFailure,
  SupplierFailure,
} from "@/api/types"
import {
  COLOR,
  PAGE,
  clean,
  drawLetterhead,
  formatDate,
  stampPageFurniture,
} from "./theme"

export type FailureSection = "supplier" | "stage" | "reason" | "batch" | "failed"

export interface FailureReportFilters {
  from?: string
  to?: string
}

export type FailureRows =
  | SupplierFailure[]
  | StageFailure[]
  | ReasonFailure[]
  | BatchFailure[]
  | Job[]

interface SectionMeta {
  title: string
  description: string
  slug: string
  head: string[]
  widths: number[]
  align?: Array<"left" | "right">
  rateColumn?: number
  periodNote: string
}

const SECTIONS: Record<FailureSection, SectionMeta> = {
  supplier: {
    title: "Failure rate by supplier",
    description: "Failed jobs against finished jobs for every active supplier.",
    slug: "failures-by-supplier",
    head: ["Supplier", "Finished", "Failed", "In progress", "Failure rate"],
    widths: [64, 24, 24, 34, 34],
    rateColumn: 4,
    periodNote: "Period applies to job creation dates.",
  },
  stage: {
    title: "Failures by stage",
    description: "Failed stage actions against every action taken at that stage.",
    slug: "failures-by-stage",
    head: ["Stage", "Actions", "Failed", "Failure rate"],
    widths: [72, 36, 36, 36],
    rateColumn: 3,
    periodNote: "Period applies to stage completion dates.",
  },
  reason: {
    title: "Failures by reason",
    description: "How recorded failures are attributed.",
    slug: "failures-by-reason",
    head: ["Fail reason", "Failures"],
    widths: [140, 40],
    periodNote: "Period applies to stage completion dates.",
  },
  batch: {
    title: "Failure rate by raw material",
    description: "Raw materials with their supplier and failure rate.",
    slug: "failures-by-batch",
    head: ["Raw material", "Supplier", "Status", "Finished", "Failed", "Rate"],
    widths: [34, 54, 26, 22, 22, 22],
    rateColumn: 5,
    periodNote: "Period applies to job creation dates.",
  },
  failed: {
    title: "Failed jobs register",
    description: "Every failed job in the period, newest first.",
    slug: "failed-jobs",
    head: ["Job", "Raw material", "Supplier", "Die type", "Plant", "Created"],
    widths: [28, 26, 40, 26, 26, 34],
    align: ["left", "left", "left", "left", "left", "left"],
    periodNote: "Period applies to job creation dates.",
  },
}

function rateColor(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return COLOR.muted
  if (rate >= 30) return COLOR.danger
  if (rate >= 15) return COLOR.warning
  return COLOR.success
}

function rateText(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? "—" : `${rate}%`
}

function overallRate(failed: number, finished: number): number | null {
  if (finished === 0) return null
  return Math.round((1000 * failed) / finished) / 10
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return count === 1 ? singular : pluralForm
}

interface SectionContent {
  summary: string
  body: string[][]
}

function sectionContent(section: FailureSection, rows: FailureRows): SectionContent {
  switch (section) {
    case "supplier": {
      const items = rows as SupplierFailure[]
      const finished = items.reduce((total, row) => total + row.finished_jobs, 0)
      const failed = items.reduce((total, row) => total + row.failed_jobs, 0)
      return {
        summary: `${items.length} ${plural(items.length, "supplier")} · ${finished} finished ${plural(
          finished,
          "job"
        )} · ${failed} failed · ${rateText(overallRate(failed, finished))} overall failure rate`,
        body: items.map((row) => [
          row.name,
          String(row.finished_jobs),
          String(row.failed_jobs),
          String(row.in_progress_jobs),
          rateText(row.failure_rate),
        ]),
      }
    }
    case "stage": {
      const items = rows as StageFailure[]
      const actions = items.reduce((total, row) => total + row.total_actions, 0)
      const failed = items.reduce((total, row) => total + row.failed_actions, 0)
      return {
        summary: `${items.length} ${plural(items.length, "stage")} · ${actions} ${plural(
          actions,
          "stage action"
        )} · ${failed} failed · ${rateText(overallRate(failed, actions))} overall failure rate`,
        body: items.map((row) => [
          row.name,
          String(row.total_actions),
          String(row.failed_actions),
          rateText(row.failure_rate),
        ]),
      }
    }
    case "reason": {
      const items = rows as ReasonFailure[]
      const failures = items.reduce((total, row) => total + row.failures, 0)
      return {
        summary: `${items.length} ${plural(items.length, "reason")} listed · ${failures} ${plural(
          failures,
          "failure"
        )} recorded`,
        body: items.map((row) => [row.name, String(row.failures)]),
      }
    }
    case "batch": {
      const items = rows as BatchFailure[]
      const finished = items.reduce((total, row) => total + row.finished_jobs, 0)
      const failed = items.reduce((total, row) => total + row.failed_jobs, 0)
      return {
        summary: `${items.length} ${plural(items.length, "raw material", "raw materials")} · ${finished} finished ${plural(
          finished,
          "job"
        )} · ${failed} failed · ${rateText(overallRate(failed, finished))} overall failure rate`,
        body: items.map((row) => [
          row.material_type,
          row.supplier_name,
          row.status,
          String(row.finished_jobs),
          String(row.failed_jobs),
          rateText(row.failure_rate),
        ]),
      }
    }
    case "failed": {
      const items = rows as Job[]
      return {
        summary: `${items.length} failed ${plural(items.length, "job")}`,
        body: items.map((row) => [
          row.jobNo,
          row.batch?.materialType ?? "—",
          row.batch?.supplier?.name ?? "—",
          row.dieType?.name ?? "—",
          row.plant?.name ?? "—",
          formatDate(row.createdAt),
        ]),
      }
    }
  }
}

function periodText(filters: FailureReportFilters): string {
  if (filters.from && filters.to) {
    return `${formatDate(filters.from)} to ${formatDate(filters.to)}`
  }
  if (filters.from) return `From ${formatDate(filters.from)}`
  if (filters.to) return `Up to ${formatDate(filters.to)}`
  return "All dates"
}

export function failureReportFileName(
  section: FailureSection,
  filters: FailureReportFilters,
  generatedAt: Date = new Date()
): string {
  const meta = SECTIONS[section]
  const today = generatedAt.toISOString().slice(0, 10)
  const range =
    filters.from && filters.to
      ? `${filters.from}_to_${filters.to}`
      : filters.from
        ? `from_${filters.from}`
        : filters.to
          ? `to_${filters.to}`
          : today
  return `DTQS-${meta.slug}-${range}.pdf`
}

export function buildFailureReport(
  section: FailureSection,
  rows: FailureRows,
  filters: FailureReportFilters = {},
  generatedAt: Date = new Date()
): jsPDF {
  const meta = SECTIONS[section]
  const content = sectionContent(section, rows)
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })

  drawLetterhead(doc, { reportTitle: "Failure report", generatedAt })

  let y = 40

  doc.setFont("helvetica", "bold")
  doc.setFontSize(17)
  doc.setTextColor(COLOR.text)
  doc.text(clean(meta.title), PAGE.margin, y)
  y += 6

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(COLOR.muted)
  doc.text(clean(meta.description), PAGE.margin, y)
  y += 5

  doc.text(clean(`Period: ${periodText(filters)} · ${meta.periodNote}`), PAGE.margin, y)
  y += 6

  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(COLOR.text)
  doc.text(clean(content.summary), PAGE.margin, y)
  y += 6

  doc.setDrawColor(COLOR.border)
  doc.setLineWidth(0.3)
  doc.line(PAGE.margin, y - 2.5, PAGE.width - PAGE.margin, y - 2.5)

  if (content.body.length === 0) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(COLOR.muted)
    doc.text("No data for this period.", PAGE.margin, y + 4)
    y += 10
  } else {
    const columnStyles: Record<number, { cellWidth: number; halign?: "left" | "right" }> = {}
    meta.widths.forEach((width, index) => {
      columnStyles[index] = { cellWidth: width }
    })
    meta.head.forEach((_, index) => {
      const alignment = meta.align?.[index] ?? (index > 0 ? "right" : "left")
      if (alignment === "right") columnStyles[index].halign = "right"
    })

    autoTable(doc, {
      startY: y + 2,
      margin: { left: PAGE.margin, right: PAGE.margin, top: 22, bottom: 20 },
      head: [meta.head],
      body: content.body,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 8,
        cellPadding: 2,
        textColor: COLOR.text,
        lineColor: COLOR.border,
        lineWidth: 0.15,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: COLOR.primary,
        textColor: "#ffffff",
        fontStyle: "bold",
        fontSize: 8,
      },
      alternateRowStyles: { fillColor: COLOR.zebra },
      columnStyles,
      rowPageBreak: "avoid",
      didParseCell: (data) => {
        if (data.section !== "body") return
        if (meta.rateColumn !== undefined && data.column.index === meta.rateColumn) {
          const value = String(data.cell.raw)
          data.cell.styles.fontStyle = "bold"
          data.cell.styles.textColor =
            value === "—" ? COLOR.muted : rateColor(Number.parseFloat(value))
        }
      },
    })

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
    y = (finalY ?? y) + 8
  }

  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(COLOR.muted)
  const noteText =
    section === "failed"
      ? "Each job also has its own detailed traceability report, available from the Failed jobs list."
      : "Failure rate = failed ÷ (completed + failed). In-progress jobs are excluded and imported dies are never included."
  const note = doc.splitTextToSize(clean(noteText), PAGE.contentWidth) as string[]
  note.forEach((line) => {
    doc.text(line, PAGE.margin, y)
    y += 4
  })

  stampPageFurniture(doc, {
    headerLeft: "Die Traceability & Quality Tracking System",
    headerRight: meta.title,
    footerLeft: `DTQS · failure report · ${meta.title} · ${formatDate(generatedAt.toISOString())}`,
  })

  return doc
}

export function downloadFailureReport(
  section: FailureSection,
  rows: FailureRows,
  filters: FailureReportFilters = {},
  generatedAt: Date = new Date()
): void {
  buildFailureReport(section, rows, filters, generatedAt).save(
    failureReportFileName(section, filters, generatedAt)
  )
}
