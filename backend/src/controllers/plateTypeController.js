const asyncHandler = require("../utils/asyncHandler")
const { toInt, toBool } = require("../utils/query")
const plateTypeService = require("../services/plateTypeService")

const list = asyncHandler(async (req, res) => {
  const data = await plateTypeService.list({
    dieTypeId: toInt(req.query.dieTypeId),
    isActive: toBool(req.query.isActive),
  })
  res.json({ data })
})

const create = asyncHandler(async (req, res) => {
  const plateType = await plateTypeService.create(req.body, req.user)
  res.status(201).json({ data: plateType })
})

const update = asyncHandler(async (req, res) => {
  const plateType = await plateTypeService.update(req.params.id, req.body, req.user)
  res.json({ data: plateType })
})

const remove = asyncHandler(async (req, res) => {
  const result = await plateTypeService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, remove }
