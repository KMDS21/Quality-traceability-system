import { jsPDF } from "jspdf"
import { autoTable } from "jspdf-autotable"
import type { ImportedDie } from "@/api/types"
import {
  COLOR,
  PAGE,
  clean,
  drawLetterhead,
  formatDate,
  stampPageFurniture,
} from "./theme"

export interface ImportedDiesReportFilters {
  from?: string
  to?: string
}

const STATUS_LABELS: Record<string, string> = {
  in_stock: "In stock",
  out_stock: "Out of stock",
}

function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ")
}

function periodText(filters: ImportedDiesReportFilters): string {
  if (filters.from && filters.to) {
    return `${formatDate(filters.from)} to ${formatDate(filters.to)}`
  }
  if (filters.from) return `From ${formatDate(filters.from)}`
  if (filters.to) return `Up to ${formatDate(filters.to)}`
  return "All dates"
}

export function importedDiesReportFileName(
  filters: ImportedDiesReportFilters,
  generatedAt: Date = new Date()
): string {
  const today = generatedAt.toISOString().slice(0, 10)
  const range =
    filters.from && filters.to
      ? `${filters.from}_to_${filters.to}`
      : filters.from
        ? `from_${filters.from}`
        : filters.to
          ? `to_${filters.to}`
          : today
  return `DTQS-imported-dies-${range}.pdf`
}

export function buildImportedDiesReport(
  rows: ImportedDie[],
  filters: ImportedDiesReportFilters = {},
  generatedAt: Date = new Date()
): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })

  drawLetterhead(doc, { reportTitle: "Imported dies register", generatedAt })

  let y = 40

  doc.setFont("helvetica", "bold")
  doc.setFontSize(17)
  doc.setTextColor(COLOR.text)
  doc.text("Imported dies register", PAGE.margin, y)
  y += 6

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(COLOR.muted)
  doc.text(
    clean("Dies bought in finished form, with supplier, plant and storage details."),
    PAGE.margin,
    y
  )
  y += 5
  doc.text(clean(`Received: ${periodText(filters)} · period applies to the receive date.`), PAGE.margin, y)
  y += 6

  doc.setDrawColor(COLOR.border)
  doc.setLineWidth(0.3)
  doc.line(PAGE.margin, y - 2.5, PAGE.width - PAGE.margin, y - 2.5)

  if (rows.length === 0) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(COLOR.muted)
    doc.text("No imported dies recorded for this period.", PAGE.margin, y + 4)
    y += 10
  } else {
    const head = ["Reference", "Die type", "Supplier", "Plant", "Rack no", "Qty", "Status", "Received"]
    const widths = [24, 28, 30, 24, 20, 14, 20, 20]
    const columnStyles: Record<number, { cellWidth: number; halign?: "left" | "right" }> = {}
    widths.forEach((width, index) => {
      columnStyles[index] = { cellWidth: width }
    })
    columnStyles[5] = { ...columnStyles[5]!, halign: "right" }

    const body = rows.map((row) => [
      row.refNo,
      row.dieType?.name ?? "—",
      row.supplier?.name ?? "—",
      row.plant?.name ?? "—",
      row.rackNumber ?? "—",
      row.quantity === null || row.quantity === undefined ? "—" : String(row.quantity),
      statusLabel(row.status),
      formatDate(row.receiveDate),
    ])

    autoTable(doc, {
      startY: y + 2,
      margin: { left: PAGE.margin, right: PAGE.margin, top: 22, bottom: 20 },
      head: [head],
      body,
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
    })

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
    y = (finalY ?? y) + 8
  }

  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(COLOR.muted)
  const note = doc.splitTextToSize(
    clean(
      "Imported dies are stored in the register only and never appear in production analytics or failure rates."
    ),
    PAGE.contentWidth
  ) as string[]
  note.forEach((line) => {
    doc.text(line, PAGE.margin, y)
    y += 4
  })

  stampPageFurniture(doc, {
    headerLeft: "Die Traceability & Quality Tracking System",
    headerRight: "Imported dies register",
    footerLeft: `DTQS · imported dies · ${formatDate(generatedAt.toISOString())}`,
  })

  return doc
}

export function downloadImportedDiesReport(
  rows: ImportedDie[],
  filters: ImportedDiesReportFilters = {},
  generatedAt: Date = new Date()
): void {
  buildImportedDiesReport(rows, filters, generatedAt).save(
    importedDiesReportFileName(filters, generatedAt)
  )
}
