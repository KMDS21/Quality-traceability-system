const asyncHandler = require("../utils/asyncHandler")
const traceService = require("../services/traceService")

const job = asyncHandler(async (req, res) => {
  const result = await traceService.byJobNo(req.params.jobNo)
  res.json({ data: result })
})

const batch = asyncHandler(async (req, res) => {
  const result = await traceService.byBatchNo(req.params.batchNo)
  res.json({ data: result })
})

const supplier = asyncHandler(async (req, res) => {
  const result = await traceService.bySupplier(req.params.id)
  res.json({ data: result })
})

module.exports = { job, batch, supplier }
