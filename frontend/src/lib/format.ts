export function formatDate(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date)
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return "—"
  return `${rate}%`
}

export function titleCase(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

/** 1.5 -> "1h 30m", 0.75 -> "45m", 2 -> "2h". */
export function formatHours(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—"
  const hours = Number(value)
  if (!Number.isFinite(hours)) return "—"
  const totalMinutes = Math.round(hours * 60)
  const whole = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (whole === 0) return `${minutes}m`
  if (minutes === 0) return `${whole}h`
  return `${whole}h ${minutes}m`
}

/** Elapsed milliseconds -> "1h 5m", "<1m" under a minute. */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return "—"
  if (ms < 60_000) return "<1m"
  return formatHours(ms / 3_600_000)
}
