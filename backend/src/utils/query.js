function toInt(value) {
  if (value === undefined || value === null || value === "") return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : undefined
}

function toBool(value) {
  if (value === undefined || value === null || value === "") return undefined
  if (value === "true" || value === true) return true
  if (value === "false" || value === false) return false
  return undefined
}

function toText(value) {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed === "" ? undefined : trimmed
}

module.exports = { toInt, toBool, toText }
