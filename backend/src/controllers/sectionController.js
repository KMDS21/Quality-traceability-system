const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toInt, toText } = require("../utils/query")
const sectionService = require("../services/sectionService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { sections, total } = await sectionService.list(
    {
      search: toText(req.query.search),
      referenceId: toInt(req.query.referenceId),
    },
    pagination
  )
  res.json({ data: sections, meta: toPageMeta({ ...pagination, total }) })
})

const get = asyncHandler(async (req, res) => {
  const section = await sectionService.get(req.params.id)
  res.json({ data: section })
})

const report = asyncHandler(async (req, res) => {
  const payload = await sectionService.report(req.params.id)
  res.json({ data: payload })
})

const create = asyncHandler(async (req, res) => {
  const section = await sectionService.create(req.body, req.user)
  res.status(201).json({ data: section })
})

const addDies = asyncHandler(async (req, res) => {
  const section = await sectionService.addDies(req.params.id, req.body, req.user)
  res.status(201).json({ data: section })
})

const update = asyncHandler(async (req, res) => {
  const section = await sectionService.update(req.params.id, req.body, req.user)
  res.json({ data: section })
})

const remove = asyncHandler(async (req, res) => {
  const result = await sectionService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, get, report, create, addDies, update, remove }
