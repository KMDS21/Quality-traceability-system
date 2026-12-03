const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toInt } = require("../utils/query")
const jobService = require("../services/jobService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { jobs, total } = await jobService.list(
    {
      status: toText(req.query.status),
      search: toText(req.query.search),
      plantId: toInt(req.query.plantId),
      dieTypeId: toInt(req.query.dieTypeId),
      supplierId: toInt(req.query.supplierId),
      batchId: toInt(req.query.batchId),
      sectionId: toInt(req.query.sectionId),
      from: toText(req.query.from),
      to: toText(req.query.to),
    },
    pagination
  )
  res.json({ data: jobs, meta: toPageMeta({ ...pagination, total }) })
})

const options = asyncHandler(async (req, res) => {
  const data = await jobService.listForFilterOptions()
  res.json({ data })
})

const get = asyncHandler(async (req, res) => {
  const job = await jobService.get(req.params.id)
  res.json({ data: job })
})

const create = asyncHandler(async (req, res) => {
  const job = await jobService.create(req.body, req.user)
  res.status(201).json({ data: job })
})

const act = asyncHandler(async (req, res) => {
  const job = await jobService.actOnCurrentStage(req.params.id, req.body, req.user)
  res.json({ data: job })
})

const update = asyncHandler(async (req, res) => {
  const job = await jobService.update(req.params.id, req.body, req.user)
  res.json({ data: job })
})

const updateStages = asyncHandler(async (req, res) => {
  const job = await jobService.updateStageSequence(req.params.id, req.body, req.user)
  res.json({ data: job })
})

module.exports = { list, options, get, create, act, update, updateStages }
