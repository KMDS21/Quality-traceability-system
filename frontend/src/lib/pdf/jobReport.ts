import { jsPDF } from "jspdf"
import { autoTable } from "jspdf-autotable"
import type { Job, ProcessStage, StageLog } from "@/api/types"
import {
  COLOR,
  PAGE,
  clean,
  drawLetterhead,
  formatCompact,
  formatDate,
  formatDateTime,
  stampPageFurniture,
} from "./theme"

/**
 * A4 job traceability report, drawn with vector text so it stays sharp at any
 * zoom level.
 */
const STATUS: Record<Job["status"], { label: string; color: string }> = {
  in_progress: { label: "IN PROGRESS", color: COLOR.warning },
  completed: { label: "COMPLETED", color: COLOR.success },
  failed: { label: "FAILED", color: COLOR.danger },
}

function sortLogs(logs: StageLog[], stages: ProcessStage[]): StageLog[] {
  const position = new Map(stages.map((stage, index) => [stage.id, index]))
  return [...logs].sort((a, b) => {
    const ai = position.get(a.stage?.id ?? -1) ?? Number.MAX_SAFE_INTEGER
    const bi = position.get(b.stage?.id ?? -1) ?? Number.MAX_SAFE_INTEGER
    return ai - bi || a.attemptNo - b.attemptNo
  })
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
  const logs = sortLogs(job.logs ?? [], stages)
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
  drawLetterhead(doc, { reportTitle: "Job traceability report", generatedAt })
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
    `${job.dieType?.name ?? "—"} · ${job.plant?.name ?? "—"}`,
    { size: 9 }
  )

  const when =
    job.status === "in_progress"
      ? `Current stage: ${job.currentStage?.name ?? "—"}${
          job.currentStage?.workstation ? ` at ${job.currentStage.workstation.name}` : ""
        } (started ${formatDateTime(job.currentStageStartedAt)})`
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
  /* Die & plant                                                         */
  /* ------------------------------------------------------------------ */
  sectionTitle("Die & plant")

  const assetFields: Array<[string, string]> = [
    ["Die type", job.dieType?.name ?? "—"],
    ["Plant", job.plant?.name ?? "—"],
    ["Plant location", job.plant?.location ?? "—"],
  ]
  const assetWidth = PAGE.contentWidth / 3
  assetFields.forEach(([label, value], column) => {
    const x = PAGE.margin + column * assetWidth
    text(label.toUpperCase(), x, y, { size: 6.5, color: COLOR.muted, bold: true })
    const lines = doc.splitTextToSize(clean(value), assetWidth - 4) as string[]
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(COLOR.text)
    doc.text(lines.slice(0, 2), x, y + 4.2)
  })
  y += 14

  /* ------------------------------------------------------------------ */
  /* Progress                                                            */
  /* ------------------------------------------------------------------ */
  sectionTitle("Stage progress")

  text(`${progress.passed} of ${progress.total} stages passed`, PAGE.margin, y, {
    size: 8.5,
  })
  const barWidth = 104
  text(`${progress.percent}%`, PAGE.margin + barWidth, y, {
    size: 8.5,
    bold: true,
    align: "right",
  })

  const barY = y + 2.4
  const barHeight = 4
  doc.setFillColor(COLOR.border)
  doc.roundedRect(PAGE.margin, barY, barWidth, barHeight, 2, 2, "F")
  if (progress.percent > 0) {
    doc.setFillColor(COLOR.primary)
    doc.roundedRect(
      PAGE.margin,
      barY,
      Math.max(4, (barWidth * progress.percent) / 100),
      barHeight,
      2,
      2,
      "F"
    )
  }

  // The stages themselves, plain and unmarked, alongside the bar.
  if (stages.length > 0) {
    const listX = PAGE.margin + barWidth + 6
    const listWidth = PAGE.contentWidth - barWidth - 6
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    doc.setTextColor(COLOR.muted)
    const lines = doc.splitTextToSize(
      clean(stages.map((stage) => stage.name).join(" · ")),
      listWidth
    ) as string[]
    const lineHeight = 3.4
    lines.forEach((line, index) => doc.text(line, listX, y + index * lineHeight))
    const listBottom = y + Math.max(0, lines.length - 1) * lineHeight
    y = Math.max(barY + barHeight, listBottom) + 6
  } else {
    y = barY + barHeight + 6
  }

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
    log.stage?.workstation?.name ?? "—",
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
      head: [["#", "Stage", "Workstation", "Result", "Try", "Performed by", "Started", "Completed", "Fail reason"]],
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
        1: { cellWidth: 27 },
        2: { cellWidth: 26 },
        3: { cellWidth: 14 },
        4: { cellWidth: 8, halign: "center" },
        5: { cellWidth: 25 },
        6: { cellWidth: 25 },
        7: { cellWidth: 25 },
        8: { cellWidth: 22 },
      },
      rowPageBreak: "avoid",
      didParseCell: (data) => {
        if (data.section !== "body" || data.column.index !== 3) return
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
  /* Page furniture                                                      */
  /* ------------------------------------------------------------------ */
  stampPageFurniture(doc, {
    headerLeft: "Die Traceability & Quality Tracking System",
    headerRight: job.jobNo,
    footerLeft: `DTQS · system-generated quality record · ${job.jobNo} · ${formatDate(generatedAt.toISOString())}`,
  })

  return doc
}

export function downloadJobReport(job: Job, stages: ProcessStage[], generatedAt?: Date): void {
  buildJobReport(job, stages, generatedAt).save(jobReportFileName(job))
}
