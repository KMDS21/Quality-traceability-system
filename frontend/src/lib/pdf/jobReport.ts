import { jsPDF } from "jspdf"
import { autoTable } from "jspdf-autotable"
import type { Job, ProcessStage, StageLog } from "@/api/types"

/**
 * A4 job traceability report, drawn with vector text so it stays sharp at any
 * zoom level. Colours are hex copies of the app tokens in index.css, because
 * jsPDF cannot parse the oklch values Tailwind v4 uses.
 */
const COLOR = {
  primary: "#4338ca",
  text: "#1c1c1c",
  muted: "#6b7280",
  border: "#e5e7eb",
  zebra: "#fafafa",
  success: "#059669",
  danger: "#dc2626",
  dangerFill: "#fef2f2",
  warning: "#d97706",
} as const

const PAGE = {
  width: 210,
  height: 297,
  margin: 15,
  contentWidth: 180,
  footerLine: 284,
  bottomLimit: 272,
}

const STATUS: Record<Job["status"], { label: string; color: string }> = {
  in_progress: { label: "IN PROGRESS", color: COLOR.warning },
  completed: { label: "COMPLETED", color: COLOR.success },
  failed: { label: "FAILED", color: COLOR.danger },
}

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
})

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

const compactFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

function formatDate(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date)
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date)
}

/**
 * Table cells are narrow, so drop the comma and the century: "02 Dec 26 14:35".
 * Keeps every timestamp on one line instead of wrapping the time below the date.
 */
function formatCompact(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  const parts = compactFormatter.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return `${get("day")} ${get("month")} ${get("year")} ${get("hour")}:${get("minute")}`
}

/**
 * jsPDF's built-in fonts cover WinAnsi only. Dashes, curly quotes, ellipses and
 * bullets are safe, but arrows and check marks are not, so map those to text
 * and strip anything else the font cannot draw (emoji, CJK, other scripts).
 */
const UNSUPPORTED = /[^\x20-\x7E\xA0-\xFF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2020\u2021\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/g

function clean(value: unknown): string {
  return String(value ?? "")
    .replace(/[\u2192\u21D2]/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/[\u2713\u2714]/g, "OK ")
    .replace(/[\u2717\u2718]/g, "X ")
    .replace(/\u2265/g, ">=")
    .replace(/\u2264/g, "<=")
    .replace(/\u2260/g, "!=")
    .replace(/\u00A0/g, " ")
    .replace(UNSUPPORTED, "")
    .replace(/ {2,}/g, " ")
    .trim()
}

function sortLogs(logs: StageLog[]): StageLog[] {
  return [...logs].sort(
    (a, b) =>
      (a.stage?.orderNo ?? 0) - (b.stage?.orderNo ?? 0) || a.attemptNo - b.attemptNo
  )
}

interface StageProgress {
  results: Map<number, "pass" | "fail">
  passed: number
  failed: number
  total: number
  percent: number
}

function stageProgress(stages: ProcessStage[], logs: StageLog[]): StageProgress {
  const results = new Map<number, "pass" | "fail">()
  logs.forEach((log) => {
    const stageId = log.stage?.id
    if (!stageId) return
    if (log.result === "fail") results.set(stageId, "fail")
    else if (!results.has(stageId)) results.set(stageId, "pass")
  })

  let passed = 0
  let failed = 0
  stages.forEach((stage) => {
    const result = results.get(stage.id)
    if (result === "pass") passed += 1
    if (result === "fail") failed += 1
  })

  const total = stages.length
  return {
    results,
    passed,
    failed,
    total,
    percent: total === 0 ? 0 : Math.round((passed / total) * 100),
  }
}

export function jobReportFileName(job: Job): string {
  const stamp = new Date().toISOString().slice(0, 10)
  const safeJobNo = job.jobNo.replace(/[^A-Za-z0-9-_]/g, "-")
  return `DTQS-${safeJobNo}-${stamp}.pdf`
}

export function buildJobReport(
  job: Job,
  stages: ProcessStage[],
  generatedAt: Date = new Date()
): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })
  const logs = sortLogs(job.logs ?? [])
  const progress = stageProgress(stages, logs)
  const failure = logs.find((log) => log.result === "fail")

  let y = PAGE.margin

  const ensure = (height: number) => {
    if (y + height <= PAGE.bottomLimit) return
    doc.addPage()
    y = PAGE.margin + 4
  }

  const text = (
    value: string,
    x: number,
    baseline: number,
    options?: { size?: number; color?: string; bold?: boolean; align?: "left" | "right" | "center" }
  ) => {
    doc.setFont("helvetica", options?.bold ? "bold" : "normal")
    doc.setFontSize(options?.size ?? 9)
    doc.setTextColor(options?.color ?? COLOR.text)
    doc.text(clean(value), x, baseline, { align: options?.align ?? "left" })
  }

  const paragraph = (
    value: string,
    options: { size?: number; color?: string; lineHeight?: number; x?: number; width?: number }
  ) => {
    const size = options.size ?? 8.5
    const lineHeight = options.lineHeight ?? size * 0.52
    const x = options.x ?? PAGE.margin
    const width = options.width ?? PAGE.contentWidth
    doc.setFont("helvetica", "normal")
    doc.setFontSize(size)
    doc.setTextColor(options.color ?? COLOR.text)
    const lines = doc.splitTextToSize(clean(value) || "—", width) as string[]
    lines.forEach((line) => {
      ensure(lineHeight)
      doc.text(line, x, y)
      y += lineHeight
    })
  }

  const sectionTitle = (title: string) => {
    ensure(10)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.setTextColor(COLOR.primary)
    doc.setCharSpace(0.4)
    doc.text(title.toUpperCase(), PAGE.margin, y)
    doc.setCharSpace(0)
    doc.setDrawColor(COLOR.border)
    doc.setLineWidth(0.3)
    doc.line(PAGE.margin, y + 1.6, PAGE.width - PAGE.margin, y + 1.6)
    y += 6.5
  }

  /* ------------------------------------------------------------------ */
  /* Letterhead                                                          */
  /* ------------------------------------------------------------------ */
  doc.setFillColor(COLOR.primary)
  doc.roundedRect(PAGE.margin, 13, 11, 11, 2, 2, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.setTextColor("#ffffff")
  doc.text("DT", PAGE.margin + 5.5, 20.1, { align: "center" })

  text("Die Traceability & Quality Tracking System", PAGE.margin + 15, 18.4, {
    size: 12.5,
    bold: true,
  })
  text("Quality record · system generated", PAGE.margin + 15, 22.8, {
    size: 7.5,
    color: COLOR.muted,
  })

  text("JOB TRACEABILITY REPORT", PAGE.width - PAGE.margin, 16.6, {
    size: 7.5,
    color: COLOR.muted,
    bold: true,
    align: "right",
  })
  text(`Generated ${formatDateTime(generatedAt.toISOString())}`, PAGE.width - PAGE.margin, 20.8, {
    size: 7.5,
    color: COLOR.muted,
    align: "right",
  })

  doc.setDrawColor(COLOR.primary)
  doc.setLineWidth(0.6)
  doc.line(PAGE.margin, 28, PAGE.width - PAGE.margin, 28)
  y = 40

  /* ------------------------------------------------------------------ */
  /* Job identity                                                        */
  /* ------------------------------------------------------------------ */
  text(job.jobNo, PAGE.margin, y, { size: 20, bold: true })

  const status = STATUS[job.status] ?? STATUS.in_progress
  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  const statusWidth = doc.getTextWidth(status.label) + 8
  const statusX = PAGE.width - PAGE.margin - statusWidth
  doc.setFillColor(status.color)
  doc.roundedRect(statusX, 33, statusWidth, 6.5, 1.5, 1.5, "F")
  doc.setTextColor("#ffffff")
  doc.text(status.label, statusX + statusWidth / 2, 37.4, { align: "center" })

  y = 45.5
  paragraph(
    `${job.dieType?.name ?? "—"} · Plant ${job.plant?.name ?? "—"}`,
    { size: 9 }
  )

  const when =
    job.status === "in_progress"
      ? `Current stage: ${job.currentStage?.name ?? "—"} (started ${formatDateTime(job.currentStageStartedAt)})`
      : `Finished: ${formatDateTime(job.finishedAt)}`
  paragraph(`Created ${formatDateTime(job.createdAt)} by ${job.creator?.name ?? "—"} · ${when}`, {
    size: 8,
    color: COLOR.muted,
  })

  y += 4

  /* ------------------------------------------------------------------ */
  /* Material origin                                                     */
  /* ------------------------------------------------------------------ */
  sectionTitle("Material origin")

  const batch = job.batch
  const fields: Array<[string, string]> = [
    ["Batch number", batch?.batchNo ?? "—"],
    ["Material", batch?.materialType ?? "—"],
    [
      "Quantity",
      batch?.quantity != null && batch.quantity !== ""
        ? `${batch.quantity}${batch.unit ? ` ${batch.unit}` : ""}`
        : "—",
    ],
    ["Supplier", batch?.supplier?.name ?? "—"],
    ["Received", formatDate(batch?.receivedDate)],
    ["Batch status", batch?.status ?? "—"],
  ]

  const columns = 3
  const columnWidth = PAGE.contentWidth / columns
  for (let index = 0; index < fields.length; index += columns) {
    ensure(11)
    fields.slice(index, index + columns).forEach(([label, value], column) => {
      const x = PAGE.margin + column * columnWidth
      text(label.toUpperCase(), x, y, { size: 6.5, color: COLOR.muted, bold: true })
      const lines = doc.splitTextToSize(clean(value), columnWidth - 4) as string[]
      doc.setFont("helvetica", "normal")
      doc.setFontSize(8.5)
      doc.setTextColor(COLOR.text)
      doc.text(lines.slice(0, 2), x, y + 4.2)
    })
    y += 11
  }

  if (batch?.remarks) {
    paragraph(`Batch remarks: ${batch.remarks}`, { size: 8, color: COLOR.muted })
    y += 1
  }

  y += 3

  /* ------------------------------------------------------------------ */
  /* Progress                                                            */
  /* ------------------------------------------------------------------ */
  sectionTitle("Stage progress")

  text(`${progress.passed} of ${progress.total} stages complete`, PAGE.margin, y, {
    size: 8.5,
  })
  text(`${progress.percent}%`, PAGE.width - PAGE.margin, y, {
    size: 8.5,
    bold: true,
    align: "right",
  })

  const barY = y + 2.4
  const barHeight = 4
  doc.setFillColor(COLOR.border)
  doc.roundedRect(PAGE.margin, barY, PAGE.contentWidth, barHeight, 2, 2, "F")
  if (progress.percent > 0) {
    doc.setFillColor(COLOR.primary)
    doc.roundedRect(
      PAGE.margin,
      barY,
      Math.max(4, (PAGE.contentWidth * progress.percent) / 100),
      barHeight,
      2,
      2,
      "F"
    )
  }
  y = barY + barHeight + 6

  const currentStageId = job.status === "in_progress" ? job.currentStage?.id : undefined
  if (stages.length > 0) {
    const markers = stages.map((stage) => {
      const result = progress.results.get(stage.id)
      const marker =
        result === "pass"
          ? "PASS"
          : result === "fail"
            ? "FAIL"
            : stage.id === currentStageId
              ? "NOW"
              : "PENDING"
      return `[${marker}] ${stage.name}`
    })
    paragraph(markers.join(" · "), { size: 8, color: COLOR.text })
  }
  y += 3

  /* ------------------------------------------------------------------ */
  /* Failure                                                             */
  /* ------------------------------------------------------------------ */
  if (failure) {
    const message = `Failed at ${failure.stage?.name ?? "—"} - ${
      failure.failReason?.name ?? "reason not recorded"
    }${failure.failNote ? `: ${failure.failNote}` : ""}`
    doc.setFont("helvetica", "bold")
    doc.setFontSize(8)
    const lines = doc.splitTextToSize(clean(message), PAGE.contentWidth - 10) as string[]
    const boxHeight = lines.length * 4.2 + 6
    ensure(boxHeight + 4)
    doc.setFillColor(COLOR.dangerFill)
    doc.roundedRect(PAGE.margin, y, PAGE.contentWidth, boxHeight, 1.5, 1.5, "F")
    doc.setFillColor(COLOR.danger)
    doc.rect(PAGE.margin, y, 1.5, boxHeight, "F")
    doc.setTextColor(COLOR.danger)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(8)
    lines.forEach((line, index) => {
      doc.text(line, PAGE.margin + 5, y + 4.4 + index * 4.2)
    })
    y += boxHeight + 5
  }

  y += 2

  /* ------------------------------------------------------------------ */
  /* Stage history                                                       */
  /* ------------------------------------------------------------------ */
  sectionTitle("Stage history")

  const body = logs.map((log, index) => [
    String(index + 1),
    log.stage?.name ?? "—",
    log.result === "pass" ? "Pass" : "Fail",
    String(log.attemptNo),
    log.performer?.name ?? "—",
    formatCompact(log.startedAt),
    formatCompact(log.completedAt),
    log.failReason
      ? `${log.failReason.name}${log.failNote ? `: ${log.failNote}` : ""}`
      : "—",
  ])

  if (body.length === 0) {
    paragraph("No stage actions have been recorded yet.", { size: 8.5, color: COLOR.muted })
    y += 2
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: PAGE.margin, right: PAGE.margin, top: 22, bottom: 20 },
      head: [["#", "Stage", "Result", "Try", "Performed by", "Started", "Completed", "Fail reason"]],
      body,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.5,
        cellPadding: 1.8,
        textColor: COLOR.text,
        lineColor: COLOR.border,
        lineWidth: 0.15,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: COLOR.primary,
        textColor: "#ffffff",
        fontStyle: "bold",
        fontSize: 7.5,
      },
      alternateRowStyles: { fillColor: COLOR.zebra },
      columnStyles: {
        0: { cellWidth: 8, halign: "center" },
        1: { cellWidth: 34 },
        2: { cellWidth: 16 },
        3: { cellWidth: 10, halign: "center" },
        4: { cellWidth: 30 },
        5: { cellWidth: 26 },
        6: { cellWidth: 26 },
        7: { cellWidth: 30 },
      },
      rowPageBreak: "avoid",
      didParseCell: (data) => {
        if (data.section !== "body" || data.column.index !== 2) return
        const value = String(data.cell.raw)
        data.cell.styles.textColor = value === "Pass" ? COLOR.success : COLOR.danger
        data.cell.styles.fontStyle = "bold"
      },
    })

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
    y = (finalY ?? y) + 9
  }

  /* ------------------------------------------------------------------ */
  /* Description                                                         */
  /* ------------------------------------------------------------------ */
  sectionTitle("Job description")
  paragraph(job.notes?.trim() ? job.notes : "No description was added.", { size: 8.5 })
  y += 5

  /* ------------------------------------------------------------------ */
  /* Sign-off                                                            */
  /* ------------------------------------------------------------------ */
  ensure(46)
  sectionTitle("Sign-off")

  const signatures: Array<[string, string]> = [
    ["Prepared by", `${job.creator?.name ?? "—"} · Job creator`],
    ["Checked by", "Name · Date"],
    ["Approved by", "Name · Date"],
  ]
  signatures.forEach(([label, caption], index) => {
    const x = PAGE.margin + index * 62
    text(label.toUpperCase(), x, y, { size: 6.5, color: COLOR.muted, bold: true })
    doc.setDrawColor(COLOR.text)
    doc.setLineWidth(0.25)
    doc.line(x, y + 11, x + 50, y + 11)
    text(caption, x, y + 15.5, { size: 7.5, color: COLOR.muted })
  })
  y += 24

  /* ------------------------------------------------------------------ */
  /* Page furniture                                                      */
  /* ------------------------------------------------------------------ */
  const pageCount = doc.getNumberOfPages()

  for (let page = 2; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.setTextColor(COLOR.muted)
    doc.text("Die Traceability & Quality Tracking System", PAGE.margin, 12)
    doc.text(job.jobNo, PAGE.width - PAGE.margin, 12, { align: "right" })
    doc.setDrawColor(COLOR.border)
    doc.setLineWidth(0.3)
    doc.line(PAGE.margin, 14.5, PAGE.width - PAGE.margin, 14.5)
  }

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setDrawColor(COLOR.border)
    doc.setLineWidth(0.3)
    doc.line(PAGE.margin, PAGE.footerLine, PAGE.width - PAGE.margin, PAGE.footerLine)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(7)
    doc.setTextColor(COLOR.muted)
    doc.text(
      clean(`DTQS · system-generated quality record · ${job.jobNo} · ${formatDate(generatedAt.toISOString())}`),
      PAGE.margin,
      PAGE.footerLine + 5
    )
    doc.text(`Page ${page} of ${pageCount}`, PAGE.width - PAGE.margin, PAGE.footerLine + 5, {
      align: "right",
    })
  }

  return doc
}

export function downloadJobReport(job: Job, stages: ProcessStage[], generatedAt?: Date): void {
  buildJobReport(job, stages, generatedAt).save(jobReportFileName(job))
}
