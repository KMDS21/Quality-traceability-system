const asyncHandler = require("../utils/asyncHandler")
const referenceService = require("../services/referenceService")

const list = asyncHandler(async (req, res) => {
  const data = await referenceService.list()
  res.json({ data })
})

const create = asyncHandler(async (req, res) => {
  const reference = await referenceService.create(req.body, req.user)
  res.status(201).json({ data: reference })
})

const update = asyncHandler(async (req, res) => {
  const reference = await referenceService.update(req.params.id, req.body, req.user)
  res.json({ data: reference })
})

const remove = asyncHandler(async (req, res) => {
  const result = await referenceService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, remove }
