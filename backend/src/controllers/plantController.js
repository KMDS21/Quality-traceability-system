const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toBool } = require("../utils/query")
const plantService = require("../services/plantService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await plantService.list({
    ...pagination,
    search: toText(req.query.search),
    isActive: toBool(req.query.isActive),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

const create = asyncHandler(async (req, res) => {
  const plant = await plantService.create(req.body, req.user)
  res.status(201).json({ data: plant })
})

const update = asyncHandler(async (req, res) => {
  const plant = await plantService.update(req.params.id, req.body, req.user)
  res.json({ data: plant })
})

const remove = asyncHandler(async (req, res) => {
  const result = await plantService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, remove }
