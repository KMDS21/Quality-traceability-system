const asyncHandler = require("../utils/asyncHandler")
const { toInt, toText, toBool } = require("../utils/query")
const processTemplateService = require("../services/processTemplateService")

const list = asyncHandler(async (req, res) => {
  const data = await processTemplateService.list({
    plateTypeId: toInt(req.query.plateTypeId),
    complexity: toText(req.query.complexity),
    isActive: toBool(req.query.isActive),
  })
  res.json({ data })
})

const get = asyncHandler(async (req, res) => {
  const template = await processTemplateService.get(req.params.id)
  res.json({ data: template })
})

const save = asyncHandler(async (req, res) => {
  const template = await processTemplateService.save(req.body, req.user)
  res.json({ data: template })
})

const remove = asyncHandler(async (req, res) => {
  const result = await processTemplateService.remove(req.params.id, req.user)
  res.json({ data: result })
})

module.exports = { list, get, save, remove }
