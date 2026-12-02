const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toInt } = require("../utils/query")
const auditService = require("../services/auditService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await auditService.list({
    ...pagination,
    entity: toText(req.query.entity),
    entityId: toInt(req.query.entityId),
    userId: toInt(req.query.userId),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

module.exports = { list }
