const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toBool } = require("../utils/query")
const supplierService = require("../services/supplierService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await supplierService.list({
    ...pagination,
    search: toText(req.query.search),
    isActive: toBool(req.query.isActive),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

const create = asyncHandler(async (req, res) => {
  const supplier = await supplierService.create(req.body, req.user)
  res.status(201).json({ data: supplier })
})

const update = asyncHandler(async (req, res) => {
  const supplier = await supplierService.update(req.params.id, req.body, req.user)
  res.json({ data: supplier })
})

const batches = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const result = await supplierService.batches(req.params.id, pagination)
  res.json({
    data: { supplier: result.supplier, batches: result.rows },
    meta: toPageMeta({ ...pagination, total: result.count }),
  })
})

const remove = asyncHandler(async (req, res) => {
  const result = await supplierService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, batches, remove }
