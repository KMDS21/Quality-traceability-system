const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toBool } = require("../utils/query")
const workstationService = require("../services/workstationService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await workstationService.list({
    ...pagination,
    search: toText(req.query.search),
    isActive: toBool(req.query.isActive),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

const create = asyncHandler(async (req, res) => {
  const workstation = await workstationService.create(req.body, req.user)
  res.status(201).json({ data: workstation })
})

const update = asyncHandler(async (req, res) => {
  const workstation = await workstationService.update(req.params.id, req.body, req.user)
  res.json({ data: workstation })
})

const remove = asyncHandler(async (req, res) => {
  const result = await workstationService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, remove }