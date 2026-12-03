import { jsPDF } from "jspdf"
import { autoTable } from "jspdf-autotable"
import type { Job, JobStage, Section, StageLog } from "@/api/types"
import { formatDuration, titleCase } from "@/lib/format"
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
 * A4 report for one section: the shared setup, every die's status and the full
 * stage history of every die job in the section. Drawn with vector text.
 */
const DASH = "—"

const JOB_STATUS: Record<Job["status"], { label: string; color: string }> = {
  in_progress: { label: "In progress", color: COLOR.warning },
  completed: { label: "Completed", color: COLOR.success },
  failed: { label: "Failed", color: COLOR.danger },
}

const STAGE_STATUS = {
  passed: { label: "Passed", color: COLOR.success },
  failed: { label: "Failed", color: COLOR.danger },
  current: { label: "In progress", color: COLOR.primary },
  pending: { label: "Not started", color: COLOR.muted },
} as const

type StageState = keyof typeof STAGE_STATUS

interface StageRow {
  index: number
  stage: JobStage["stage"] | StageLog["stage"]
  planned: number
  state: StageState
  attempts: number
  performer: string
  finishedAt: string | null
  actualMs: number | null
  varianceMs: number | null
}

function plannedHoursOf(entry: JobStage): number {
  return Number(entry.plannedHours) || 0
}

function sortSequence(job: Job): JobStage[] {
  return [...(job.stageSequence ?? [])].sort((a, b) => a.orderNo - b.orderNo)
}

function logDuration(log?: StageLog): number | null {
  if (!log?.startedAt || !log?.completedAt) return null
  const start = new Date(log.startedAt).getTime()
  const end = new Date(log.completedAt).getTime()
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null
  return end - start
}

function durationLabel(ms: number | null): string {
  if (ms === null) return DASH
  return formatDuration(ms) ?? DASH
}

function stageRows(job: Job): StageRow[] {
  const sequence = sortSequence(job)
  const logs = job.logs ?? []

  const latestFor = (stageId: number): StageLog | undefined =>
    logs
      .filter((log) => Number(log.stage?.id) === stageId)
      .sort((a, b) => b.attemptNo - a.attemptNo)[0]

  const attemptsFor = (stageId: number): number =>
    logs.filter((log) => Number(log.stage?.id) === stageId).length

  if (sequence.length === 0) {
    // Legacy jobs without a stored sequence: fall back to the recorded history.
    return logs.map((log, index) => {
      const planned = 0
      const ms = logDuration(log)
      return {
        index: index + 1,
        stage: log.stage,
        planned,
        state: log.result === "pass" ? "passed" : "failed",
        attempts: attemptsFor(Number(log.stage?.id)),
        performer: log.performer?.name ?? DASH,
        finishedAt: log.completedAt ?? null,
        actualMs: ms,
        varianceMs: null,
      }
    })
  }

  return sequence.map((entry, index) => {
    const stageId = Number(entry.stageId)
    const latest = latestFor(stageId)
    const planned = plannedHoursOf(entry)

    let state: StageState = "pending"
    if (latest?.result === "fail") state = "failed"
    else if (latest?.result === "pass") state = "passed"
    else if (
      job.status === "in_progress" &&
      Number(job.currentStage?.id) === stageId
    ) {
      state = "current"
    }

    const ms = logDuration(latest)
    return {
      index: index + 1,
      stage: entry.stage,
      planned,
      state,
      attempts: attemptsFor(stageId),
      performer: latest?.performer?.name ?? DASH,
      finishedAt: latest?.completedAt ?? null,
      actualMs: ms,
      varianceMs:
        ms !== null && planned > 0 ? ms - planned * 3_600_000 : null,
    }
  })
}

function jobFailure(job: Job): StageLog | undefined {
  return (job.logs ?? []).find((log) => log.result === "fail")
}

export function sectionReportFileName(section: Section): string {
  const stamp = new Date().toISOString().slice(0, 10)
  const reference = section.reference?.referenceNo ?? "REF"
  const base = `${reference}-${section.sectionNo}`.replace(/[^A-Za-z0-9-_]/g, "-")
  return `DTQS-${base}-${stamp}.pdf`
}

export function buildSectionReport(
  section: Section,
  jobs: Job[],
  generatedAt: Date = new Date()
): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })
  const ordered = [...jobs].sort((a, b) => (a.dieNo ?? 0) - (b.dieNo ?? 0))

  let y = PAGE.margin

  const ensure = (height: number) => {
    if (y + height <= PAGE.bottomLimit) return
    doc.addPage()
    y = PAGE.margin + 6
  }

  const text = (
    value: string,
    x: number,
    baseline: number,
    options?: {
      size?: number
      color?: string
      bold?: boolean
      align?: "left" | "right" | "center"
    }
  ) => {
    doc.setFont("helvetica", options?.bold ? "bold" : "normal")
    doc.setFontSize(options?.size ?? 9)
    doc.setTextColor(options?.color ?? COLOR.text)
    doc.text(clean(value), x, baseline, { align: options?.align ?? "left" })
  }

  const paragraph = (
    value: string,
    options: {
      size?: number
      color?: string
      lineHeight?: number
      x?: number
      width?: number
    }
  ) => {
    const size = options.size ?? 8.5
    const lineHeight = options.lineHeight ?? size * 0.52
    const x = options.x ?? PAGE.margin
    const width = options.width ?? PAGE.contentWidth
    doc.setFont("helvetica", "normal")
    doc.setFontSize(size)
    doc.setTextColor(options.color ?? COLOR.text)
    const lines = doc.splitTextToSize(clean(value) || DASH, width) as string[]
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

  const statusPill = (label: string, color: string, rightX: number, baseline: number) => {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    const width = doc.getTextWidth(label) + 7
    const x = rightX - width
    doc.setFillColor(color)
    doc.roundedRect(x, baseline - 4.8, width, 6, 1.5, 1.5, "F")
    doc.setTextColor("#ffffff")
    doc.text(clean(label), x + width / 2, baseline - 0.6, { align: "center" })
  }

  /* ------------------------------------------------------------------ */
  /* Letterhead                                                          */
  /* ------------------------------------------------------------------ */
  drawLetterhead(doc, { reportTitle: "Section traceability report", generatedAt })
  y = 41

  /* ------------------------------------------------------------------ */
  /* Section identity                                                    */
  /* ------------------------------------------------------------------ */
  const referenceNo = section.reference?.referenceNo ?? DASH
  text(`${referenceNo} / ${section.sectionNo}`, PAGE.margin, y, { size: 19, bold: true })
  if (section.rackNo) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    const rackLabel = `RACK ${section.rackNo}`
    const rackWidth = doc.getTextWidth(clean(rackLabel)) + 8
    const rackX = PAGE.width - PAGE.margin - rackWidth
    doc.setDrawColor(COLOR.primary)
    doc.setLineWidth(0.3)
    doc.roundedRect(rackX, y - 5.6, rackWidth, 7, 1.5, 1.5, "S")
    doc.setTextColor(COLOR.primary)
    doc.text(clean(rackLabel), rackX + rackWidth / 2, y - 0.7, { align: "center" })
  }

  y += 5.5
  paragraph(
    [
      section.dieType?.name ?? DASH,
      section.plateType?.name,
      section.complexity && section.complexity !== "none"
        ? titleCase(section.complexity)
        : null,
      section.plant?.name ?? DASH,
      `${section.progress.total} ${section.progress.total === 1 ? "die" : "dies"}`,
    ]
      .filter(Boolean)
      .join(" · "),
    { size: 9 }
  )
  paragraph(`Created ${formatDateTime(section.createdAt)}`, {
    size: 8,
    color: COLOR.muted,
  })
  y += 3

  /* ------------------------------------------------------------------ */
  /* Status tiles                                                        */
  /* ------------------------------------------------------------------ */
  sectionTitle("Section status")

  const tiles: Array<[string, number, string]> = [
    ["Total dies", section.progress.total, COLOR.text],
    ["In progress", section.progress.inProgress, COLOR.warning],
    ["Completed", section.progress.completed, COLOR.success],
    ["Failed", section.progress.failed, COLOR.danger],
  ]
  const tileGap = 3
  const tileWidth = (PAGE.contentWidth - tileGap * (tiles.length - 1)) / tiles.length
  ensure(20)
  tiles.forEach(([label, count, color], index) => {
    const x = PAGE.margin + index * (tileWidth + tileGap)
    doc.setFillColor(COLOR.zebra)
    doc.roundedRect(x, y, tileWidth, 15, 1.5, 1.5, "F")
    text(label.toUpperCase(), x + 4, y + 5, { size: 6.5, color: COLOR.muted, bold: true })
    text(String(count), x + 4, y + 12.4, { size: 13, color, bold: true })
  })
  y += 20

  // Overall stage progress across every die in the section.
  const rowsByJob = new Map<number, StageRow[]>()
  ordered.forEach((job) => rowsByJob.set(job.id, stageRows(job)))
  const allRows = ordered.flatMap((job) => rowsByJob.get(job.id) ?? [])
  const passedStages = allRows.filter((row) => row.state === "passed").length
  const totalStages = allRows.length
  const percent = totalStages === 0 ? 0 : Math.round((passedStages / totalStages) * 100)

  text(`${passedStages} of ${totalStages} stages passed`, PAGE.margin, y, { size: 8 })
  text(`${percent}%`, PAGE.margin + 96, y, { size: 8, bold: true, align: "right" })

  const barY = y + 2.4
  const barWidth = 96
  const barHeight = 4
  doc.setFillColor(COLOR.border)
  doc.roundedRect(PAGE.margin, barY, barWidth, barHeight, 2, 2, "F")
  if (percent > 0) {
    doc.setFillColor(COLOR.primary)
    doc.roundedRect(
      PAGE.margin,
      barY,
      Math.max(4, (barWidth * percent) / 100),
      barHeight,
      2,
      2,
      "F"
    )
  }

  const summaryX = PAGE.margin + barWidth + 8
  const summaryWidth = PAGE.contentWidth - barWidth - 8
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(COLOR.muted)
  const stageNames = Array.from(
    new Set(allRows.map((row) => row.stage?.name).filter(Boolean) as string[])
  )
  const stageLines = doc.splitTextToSize(
    clean(stageNames.join(" · ")) || DASH,
    summaryWidth
  ) as string[]
  stageLines.forEach((line, index) => doc.text(line, summaryX, y + index * 3.4))
  y = Math.max(barY + barHeight, y + Math.max(0, stageLines.length - 1) * 3.4) + 7

  /* ------------------------------------------------------------------ */
  /* Shared setup                                                        */
  /* ------------------------------------------------------------------ */
  sectionTitle("Shared setup")

  const fields: Array<[string, string]> = [
    ["Reference", referenceNo],
    ["Section", section.sectionNo],
    ["Rack", section.rackNo ?? DASH],
    ["Die type", section.dieType?.name ?? DASH],
    ["Plate type", section.plateType?.name ?? DASH],
    [
      "Complexity",
      section.complexity && section.complexity !== "none"
        ? titleCase(section.complexity)
        : "Single process",
    ],
    ["Plant", section.plant?.name ?? DASH],
    ["Plant location", section.plant?.location ?? DASH],
    ["Raw material", section.batch?.materialType ?? DASH],
    ["Supplier", section.batch?.supplier?.name ?? DASH],
    ["Template", section.template ? "Fixed process template" : DASH],
    ["Created", formatDateTime(section.createdAt)],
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

  if (section.notes?.trim()) {
    paragraph(`Section notes: ${section.notes}`, { size: 8, color: COLOR.muted })
  }
  y += 3

  /* ------------------------------------------------------------------ */
  /* Dies overview                                                       */
  /* ------------------------------------------------------------------ */
  sectionTitle("Dies in this section")

  const overview = ordered.map((job) => {
    const rows = rowsByJob.get(job.id) ?? []
    const passed = rows.filter((row) => row.state === "passed").length
    return [
      `D${job.dieNo ?? DASH}`,
      job.jobNo,
      JOB_STATUS[job.status]?.label ?? job.status,
      job.status === "in_progress" ? job.currentStage?.name ?? DASH : DASH,
      `${passed}/${rows.length}`,
      job.hardness ?? DASH,
      job.finishedAt ? formatCompact(job.finishedAt) : DASH,
    ]
  })

  ensure(24)
  autoTable(doc, {
    startY: y,
    margin: { left: PAGE.margin, right: PAGE.margin, top: 22, bottom: 20 },
    head: [["Die", "Job number", "Status", "Current stage", "Stages", "Hardness", "Finished"]],
    body: overview.length > 0 ? overview : [["—", "No dies in this section", "—", "—", "—", "—", "—"]],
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
      0: { cellWidth: 16, fontStyle: "bold" },
      1: { cellWidth: 52 },
      2: { cellWidth: 24, fontStyle: "bold" },
      3: { cellWidth: 34 },
      4: { cellWidth: 16, halign: "center" },
      5: { cellWidth: 20 },
      6: { cellWidth: 18 },
    },
    didParseCell: (data) => {
      if (data.section !== "body" || data.column.index !== 2) return
      const value = String(data.cell.raw)
      const match = Object.values(JOB_STATUS).find((status) => status.label === value)
      if (match) data.cell.styles.textColor = match.color
    },
  })

  const overviewY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
    ?.finalY
  y = (overviewY ?? y) + 9

  /* ------------------------------------------------------------------ */
  /* Per-die detail                                                      */
  /* ------------------------------------------------------------------ */
  sectionTitle("Die details")

  ordered.forEach((job, jobIndex) => {
    const rows = rowsByJob.get(job.id) ?? []
    const status = JOB_STATUS[job.status] ?? JOB_STATUS.in_progress

    ensure(34)
    if (jobIndex > 0) y += 2

    text(`Die D${job.dieNo ?? DASH} · ${job.jobNo}`, PAGE.margin, y, { size: 11, bold: true })
    statusPill(status.label, status.color, PAGE.width - PAGE.margin, y)

    y += 4.5
    const timing =
      job.status === "in_progress"
        ? `Current stage: ${job.currentStage?.name ?? DASH}${
            job.currentStage?.workstation ? ` at ${job.currentStage.workstation.name}` : ""
          } (started ${formatDateTime(job.currentStageStartedAt)})`
        : `Finished: ${formatDateTime(job.finishedAt)}`
    paragraph(
      [
        `Created ${formatDateTime(job.createdAt)}`,
        timing,
        job.hardness ? `Final hardness ${job.hardness}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      { size: 7.8, color: COLOR.muted }
    )
    y += 3

    const failure = job.status === "failed" ? jobFailure(job) : undefined
    if (failure) {
      const message = `Failed at ${failure.stage?.name ?? DASH} - ${
        failure.failReason?.name ?? "reason not recorded"
      }${failure.failNote ? `: ${failure.failNote}` : ""}`
      doc.setFont("helvetica", "bold")
      doc.setFontSize(7.8)
      const lines = doc.splitTextToSize(clean(message), PAGE.contentWidth - 10) as string[]
      const boxHeight = lines.length * 4 + 5
      ensure(boxHeight + 2)
      doc.setFillColor(COLOR.dangerFill)
      doc.roundedRect(PAGE.margin, y, PAGE.contentWidth, boxHeight, 1.5, 1.5, "F")
      doc.setFillColor(COLOR.danger)
      doc.rect(PAGE.margin, y, 1.5, boxHeight, "F")
      doc.setTextColor(COLOR.danger)
      lines.forEach((line, index) => {
        doc.text(line, PAGE.margin + 5, y + 4.2 + index * 4)
      })
      y += boxHeight + 4
    }

    const plannedTotal = rows.reduce((sum, row) => sum + row.planned, 0)
    const actualValues = rows
      .map((row) => row.actualMs)
      .filter((value): value is number => value !== null)
    const actualTotalMs = actualValues.length
      ? actualValues.reduce((sum, value) => sum + value, 0)
      : null
    const totalVarianceMs =
      actualTotalMs === null ? null : actualTotalMs - plannedTotal * 3_600_000

    const body = rows.map((row) => {
      const state = STAGE_STATUS[row.state]
      return [
        String(row.index),
        row.stage?.name ?? DASH,
        row.stage?.workstation?.name ?? DASH,
        row.planned > 0 ? `${row.planned}` : DASH,
        row.attempts > 1 ? `${state.label} (${row.attempts} attempts)` : state.label,
        row.performer,
        row.finishedAt ? formatCompact(row.finishedAt) : DASH,
        durationLabel(row.actualMs),
        row.varianceMs === null
          ? DASH
          : row.varianceMs > 0
            ? `+${durationLabel(row.varianceMs)} over`
            : "On time",
      ]
    })

    if (body.length === 0) {
      paragraph("This die has no process stages recorded.", {
        size: 8,
        color: COLOR.muted,
      })
      y += 2
      return
    }

    ensure(20)
    autoTable(doc, {
      startY: y,
      margin: { left: PAGE.margin, right: PAGE.margin, top: 22, bottom: 20 },
      head: [
        [
          "#",
          "Stage",
          "Workstation",
          "Planned (h)",
          "Status",
          "Performed by",
          "Finished",
          "Actual",
          "Variance",
        ],
      ],
      body,
      foot: [
        [
          "",
          "Total",
          "",
          plannedTotal > 0 ? `${plannedTotal}` : DASH,
          "",
          "",
          "",
          durationLabel(actualTotalMs),
          plannedTotal > 0 && totalVarianceMs !== null
            ? totalVarianceMs > 0
              ? `+${durationLabel(totalVarianceMs)} over`
              : "On time"
            : DASH,
        ],
      ],
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 7.2,
        cellPadding: 1.6,
        textColor: COLOR.text,
        lineColor: COLOR.border,
        lineWidth: 0.15,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: COLOR.primary,
        textColor: "#ffffff",
        fontStyle: "bold",
        fontSize: 7.2,
      },
      footStyles: {
        fillColor: COLOR.zebra,
        textColor: COLOR.text,
        fontStyle: "bold",
        fontSize: 7.2,
      },
      alternateRowStyles: { fillColor: COLOR.zebra },
      columnStyles: {
        0: { cellWidth: 7, halign: "center" },
        1: { cellWidth: 34 },
        2: { cellWidth: 27 },
        3: { cellWidth: 17, halign: "center" },
        4: { cellWidth: 24, fontStyle: "bold" },
        5: { cellWidth: 25 },
        6: { cellWidth: 19 },
        7: { cellWidth: 13, halign: "right" },
        8: { cellWidth: 14, halign: "right" },
      },
      rowPageBreak: "avoid",
      didParseCell: (data) => {
        if (data.section !== "body") return
        if (data.column.index === 4) {
          const value = String(data.cell.raw)
          const state = Object.values(STAGE_STATUS).find((entry) =>
            value.startsWith(entry.label)
          )
          if (state) data.cell.styles.textColor = state.color
        }
        if (data.column.index === 8) {
          const value = String(data.cell.raw)
          data.cell.styles.textColor = value.startsWith("+")
            ? COLOR.danger
            : value === "On time"
              ? COLOR.success
              : COLOR.text
          data.cell.styles.fontStyle = value !== DASH ? "bold" : "normal"
        }
      },
    })

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY
    y = (finalY ?? y) + 8
  })

  /* ------------------------------------------------------------------ */
  /* Page furniture                                                      */
  /* ------------------------------------------------------------------ */
  stampPageFurniture(doc, {
    headerLeft: "Die Traceability & Quality Tracking System",
    headerRight: `${referenceNo} / ${section.sectionNo}`,
    footerLeft: `DTQS · system-generated quality record · ${referenceNo} / ${
      section.sectionNo
    } · ${formatDate(generatedAt.toISOString())}`,
  })

  return doc
}

export function downloadSectionReport(
  section: Section,
  jobs: Job[],
  generatedAt?: Date
): void {
  buildSectionReport(section, jobs, generatedAt).save(sectionReportFileName(section))
}
