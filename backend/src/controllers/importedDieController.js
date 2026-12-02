const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText } = require("../utils/query")
const importedDieService = require("../services/importedDieService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await importedDieService.list({
    ...pagination,
    search: toText(req.query.search),
    status: toText(req.query.status),
    from: toText(req.query.from),
    to: toText(req.query.to),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

const create = asyncHandler(async (req, res) => {
  const record = await importedDieService.create(req.body, req.user)
  res.status(201).json({ data: record })
})

const update = asyncHandler(async (req, res) => {
  const record = await importedDieService.update(req.params.id, req.body, req.user)
  res.json({ data: record })
})

const remove = asyncHandler(async (req, res) => {
  const result = await importedDieService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, create, update, remove }
