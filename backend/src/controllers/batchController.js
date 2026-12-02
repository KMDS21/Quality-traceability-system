const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toInt } = require("../utils/query")
const batchService = require("../services/batchService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await batchService.list({
    ...pagination,
    search: toText(req.query.search),
    supplierId: toInt(req.query.supplierId),
    plantId: toInt(req.query.plantId),
    status: toText(req.query.status),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

const get = asyncHandler(async (req, res) => {
  const batch = await batchService.get(req.params.id)
  res.json({ data: batch })
})

const create = asyncHandler(async (req, res) => {
  const batch = await batchService.create(req.body, req.user)
  res.status(201).json({ data: batch })
})

const update = asyncHandler(async (req, res) => {
  const batch = await batchService.update(req.params.id, req.body, req.user)
  res.json({ data: batch })
})

const jobs = asyncHandler(async (req, res) => {
  const result = await batchService.jobs(req.params.id, { limit: 100, offset: 0 })
  res.json({ data: result })
})

const remove = asyncHandler(async (req, res) => {
  const result = await batchService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, get, create, update, jobs, remove }
