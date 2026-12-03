import { jsPDF } from "jspdf"
import { autoTable } from "jspdf-autotable"
import type { Complexity, ProcessTemplate } from "@/api/types"
import { formatHours } from "@/lib/format"
import {
  COLOR,
  PAGE,
  clean,
  drawLetterhead,
  formatDate,
  stampPageFurniture,
} from "./theme"

const COMPLEXITY_RANK: Record<Complexity, number> = {
  none: 0,
  simple: 1,
  medium: 2,
  complex: 3,
}

function templateTitle(template: ProcessTemplate): string {
  const plate = template.plateType
  const die = plate?.dieType?.name
  const complexity =
    template.complexity === "none"
      ? null
      : template.complexity.charAt(0).toUpperCase() + template.complexity.slice(1)
  return [die, plate?.name, complexity].filter(Boolean).join(" / ") || "Unnamed template"
}

function totalHours(template: ProcessTemplate): number {
  return template.stages.reduce((sum, row) => sum + (Number(row.plannedHours) || 0), 0)
}

function sortedTemplates(templates: ProcessTemplate[]): ProcessTemplate[] {
  return [...templates].sort((a, b) => {
    const aDie = a.plateType?.dieType?.name ?? ""
    const bDie = b.plateType?.dieType?.name ?? ""
    if (aDie !== bDie) return aDie.localeCompare(bDie)
    const aPlate = a.plateType?.name ?? ""
    const bPlate = b.plateType?.name ?? ""
    if (aPlate !== bPlate) return aPlate.localeCompare(bPlate)
    return COMPLEXITY_RANK[a.complexity] - COMPLEXITY_RANK[b.complexity]
  })
}

export function processTemplatesReportFileName(generatedAt: Date = new Date()): string {
  return `DTQS-process-templates-${generatedAt.toISOString().slice(0, 10)}.pdf`
}

export function buildProcessTemplatesReport(
  templates: ProcessTemplate[],
  generatedAt: Date = new Date()
): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true })

  drawLetterhead(doc, { reportTitle: "Process templates", generatedAt })

  let y = 40
  const rows = sortedTemplates(templates)
  const totalStages = rows.reduce((sum, template) => sum + template.stages.length, 0)
  const plannedTotal = rows.reduce((sum, template) => sum + totalHours(template), 0)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(17)
  doc.setTextColor(COLOR.text)
  doc.text("Process templates", PAGE.margin, y)
  y += 6

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(COLOR.muted)
  doc.text(
    clean(
      "The standard stage order and planned hours for every plate. Each new job copies its plate's template."
    ),
    PAGE.margin,
    y
  )
  y += 5
  doc.text(
    clean(
      `${rows.length} ${rows.length === 1 ? "template" : "templates"} · ${totalStages} ${
        totalStages === 1 ? "stage" : "stages"
      } · ${formatHours(plannedTotal)} planned in total`
    ),
    PAGE.margin,
    y
  )
  y += 6

  doc.setDrawColor(COLOR.border)
  doc.setLineWidth(0.3)
  doc.line(PAGE.margin, y - 2.5, PAGE.width - PAGE.margin, y - 2.5)

  if (rows.length === 0) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(COLOR.muted)
    doc.text("No process templates are configured yet.", PAGE.margin, y + 4)
    y += 10
  } else {
    rows.forEach((template, index) => {
      // Keep the heading together with at least the first stage rows.
      if (y > PAGE.bottomLimit - 28) {
        doc.addPage()
        y = PAGE.margin + 4
      }

      doc.setFont("helvetica", "bold")
      doc.setFontSize(10.5)
      doc.setTextColor(COLOR.primary)
      doc.text(clean(templateTitle(template)), PAGE.margin, y)

      doc.setFont("helvetica", "normal")
      doc.setFontSize(8)
      doc.setTextColor(COLOR.muted)
      doc.text(
        clean(
          `${template.stages.length} ${
            template.stages.length === 1 ? "stage" : "stages"
          } · ${formatHours(totalHours(template))} planned`
        ),
        PAGE.width - PAGE.margin,
        y,
        { align: "right" }
      )
      y += 2.5

      const body = [...template.stages]
        .sort((a, b) => a.orderNo - b.orderNo)
        .map((row, position) => [
          String(position + 1),
          row.stage?.name ?? "—",
          row.stage?.workstation
            ? `${row.stage.workstation.name}${
                row.stage.workstation.location ? ` - ${row.stage.workstation.location}` : ""
              }`
            : "—",
          formatHours(row.plannedHours),
        ])

      autoTable(doc, {
        startY: y,
        margin: { left: PAGE.margin, right: PAGE.margin, top: 22, bottom: 20 },
        head: [["#", "Stage", "Workstation", "Planned time"]],
        body,
        foot: [["", "Total", "", formatHours(totalHours(template))]],
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 8,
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
        footStyles: {
          fillColor: COLOR.zebra,
          textColor: COLOR.text,
          fontStyle: "bold",
          fontSize: 7.5,
        },
        alternateRowStyles: { fillColor: COLOR.zebra },
        columnStyles: {
          0: { cellWidth: 8, halign: "center" },
          1: { cellWidth: 84 },
          2: { cellWidth: 60 },
          3: { cellWidth: 28, halign: "right" },
        },
        rowPageBreak: "avoid",
      })

      const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY
      y = (finalY ?? y) + (index === rows.length - 1 ? 6 : 10)
    })
  }

  stampPageFurniture(doc, {
    headerLeft: "Die Traceability & Quality Tracking System",
    headerRight: "Process templates",
    footerLeft: `DTQS · process templates · ${formatDate(generatedAt.toISOString())}`,
  })

  return doc
}

export function downloadProcessTemplatesReport(
  templates: ProcessTemplate[],
  generatedAt?: Date
): void {
  buildProcessTemplatesReport(templates, generatedAt).save(
    processTemplatesReportFileName(generatedAt ?? new Date())
  )
}
