const asyncHandler = require("../utils/asyncHandler")
const { getPagination, toPageMeta } = require("../utils/pagination")
const { toText, toBool } = require("../utils/query")
const userService = require("../services/userService")

const list = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query)
  const { rows, count } = await userService.list({
    ...pagination,
    search: toText(req.query.search),
    role: toText(req.query.role),
    isActive: toBool(req.query.isActive),
  })
  res.json({ data: rows, meta: toPageMeta({ ...pagination, total: count }) })
})

const create = asyncHandler(async (req, res) => {
  const user = await userService.create(req.body, req.user)
  res.status(201).json({ data: user })
})

const update = asyncHandler(async (req, res) => {
  const user = await userService.update(req.params.id, req.body, req.user)
  res.json({ data: user })
})

module.exports = { list, create, update }
