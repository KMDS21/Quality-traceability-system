const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function getPagination(query = {}) {
  const limit = Math.min(parsePositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT)
  const page = parsePositiveInt(query.page, 1)
  return { limit, page, offset: (page - 1) * limit }
}

function toPageMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
  }
}

module.exports = { getPagination, toPageMeta }
