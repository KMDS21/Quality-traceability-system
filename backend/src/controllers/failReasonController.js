const asyncHandler = require("../utils/asyncHandler")
const { toBool } = require("../utils/query")
const failReasonService = require("../services/failReasonService")

const list = asyncHandler(async (req, res) => {
  const includeInactive = toBool(req.query.includeInactive) === true
  const reasons = await failReasonService.list({ includeInactive })
  res.json({ data: reasons })
})

const create = asyncHandler(async (req, res) => {
  const reason = await failReasonService.create(req.body, req.user)
  res.status(201).json({ data: reason })
})

const update = asyncHandler(async (req, res) => {
  const reason = await failReasonService.update(req.params.id, req.body, req.user)
  res.json({ data: reason })
})

const remove = asyncHandler(async (req, res) => {
  const result = await failReasonService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, remove }
