import type { jsPDF } from "jspdf"

/**
 * Shared A4 furniture for every PDF the app produces. Colours are hex copies of
 * the app tokens in index.css because jsPDF cannot parse oklch.
 */
export const COLOR = {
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

export const PAGE = {
  width: 210,
  height: 297,
  margin: 15,
  contentWidth: 180,
  footerLine: 284,
  bottomLimit: 272,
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

export function formatDate(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date)
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : dateTimeFormatter.format(date)
}

/**
 * Table cells are narrow, so drop the comma and the century: "02 Dec 26 14:35".
 * Keeps every timestamp on one line instead of wrapping the time below the date.
 */
export function formatCompact(value?: string | null): string {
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
const UNSUPPORTED =
  /[^\x20-\x7E\xA0-\xFF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018\u2019\u201A\u201C\u201D\u201E\u2020\u2021\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]/g

export function clean(value: unknown): string {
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

/** DT badge, system name and the right-hand report meta. Returns the rule baseline. */
export function drawLetterhead(
  doc: jsPDF,
  options: { reportTitle: string; generatedAt: Date }
): number {
  doc.setFillColor(COLOR.primary)
  doc.roundedRect(PAGE.margin, 13, 11, 11, 2, 2, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.setTextColor("#ffffff")
  doc.text("DT", PAGE.margin + 5.5, 20.1, { align: "center" })

  doc.setFont("helvetica", "bold")
  doc.setFontSize(12.5)
  doc.setTextColor(COLOR.text)
  doc.text("Die Traceability & Quality Tracking System", PAGE.margin + 15, 18.4)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(COLOR.muted)
  doc.text("Quality record · system generated", PAGE.margin + 15, 22.8)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(7.5)
  doc.setTextColor(COLOR.muted)
  doc.text(options.reportTitle.toUpperCase(), PAGE.width - PAGE.margin, 16.6, {
    align: "right",
  })

  doc.setFont("helvetica", "normal")
  doc.text(`Generated ${formatDateTime(options.generatedAt.toISOString())}`, PAGE.width - PAGE.margin, 20.8, {
    align: "right",
  })

  doc.setDrawColor(COLOR.primary)
  doc.setLineWidth(0.6)
  doc.line(PAGE.margin, 28, PAGE.width - PAGE.margin, 28)
  return 28
}

/** Running header on continuation pages, plus the footer and page numbers on all pages. */
export function stampPageFurniture(
  doc: jsPDF,
  options: { headerLeft: string; headerRight: string; footerLeft: string }
): void {
  const pageCount = doc.getNumberOfPages()

  for (let page = 2; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.setTextColor(COLOR.muted)
    doc.text(clean(options.headerLeft), PAGE.margin, 12)
    doc.text(clean(options.headerRight), PAGE.width - PAGE.margin, 12, { align: "right" })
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
    doc.text(clean(options.footerLeft), PAGE.margin, PAGE.footerLine + 5)
    doc.text(`Page ${page} of ${pageCount}`, PAGE.width - PAGE.margin, PAGE.footerLine + 5, {
      align: "right",
    })
  }
}
