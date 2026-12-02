const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toBool } = require("../utils/query")
const dieTypeService = require("../services/dieTypeService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await dieTypeService.list({
    ...pagination,
    search: toText(req.query.search),
    isActive: toBool(req.query.isActive),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

const create = asyncHandler(async (req, res) => {
  const dieType = await dieTypeService.create(req.body, req.user)
  res.status(201).json({ data: dieType })
})

const update = asyncHandler(async (req, res) => {
  const dieType = await dieTypeService.update(req.params.id, req.body, req.user)
  res.json({ data: dieType })
})

const remove = asyncHandler(async (req, res) => {
  const result = await dieTypeService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, remove }
