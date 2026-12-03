const asyncHandler = require("../utils/asyncHandler")
const { toBool } = require("../utils/query")
const stageCatalogService = require("../services/stageCatalogService")

const list = asyncHandler(async (req, res) => {
  const includeInactive = toBool(req.query.includeInactive) === true
  const stages = await stageCatalogService.list({ includeInactive })
  res.json({ data: stages })
})

const create = asyncHandler(async (req, res) => {
  const stage = await stageCatalogService.create(req.body, req.user)
  res.status(201).json({ data: stage })
})

const update = asyncHandler(async (req, res) => {
  const stage = await stageCatalogService.update(req.params.id, req.body, req.user)
  res.json({ data: stage })
})

const reorder = asyncHandler(async (req, res) => {
  const stages = await stageCatalogService.reorder(req.body.ids, req.user)
  res.json({ data: stages })
})

const remove = asyncHandler(async (req, res) => {
  const result = await stageCatalogService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, reorder, remove }
