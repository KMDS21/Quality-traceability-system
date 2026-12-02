const asyncHandler = require("../utils/asyncHandler")
const { toText, toInt } = require("../utils/query")
const reportService = require("../services/reportService")

function filters(req) {
  return {
    from: toText(req.query.from),
    to: toText(req.query.to),
    plantId: toInt(req.query.plantId),
    dieTypeId: toInt(req.query.dieTypeId),
  }
}

const supplierFailure = asyncHandler(async (req, res) => {
  res.json({ data: await reportService.supplierFailure(filters(req)) })
})

const batchFailure = asyncHandler(async (req, res) => {
  res.json({ data: await reportService.batchFailure(filters(req)) })
})

const stageFailure = asyncHandler(async (req, res) => {
  res.json({ data: await reportService.stageFailure(filters(req)) })
})

const reasonFailure = asyncHandler(async (req, res) => {
  res.json({ data: await reportService.reasonFailure(filters(req)) })
})

const dashboard = asyncHandler(async (req, res) => {
  res.json({ data: await reportService.dashboard({}) })
})

module.exports = { supplierFailure, batchFailure, stageFailure, reasonFailure, dashboard }
