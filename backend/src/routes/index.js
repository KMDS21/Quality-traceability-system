const express = require("express")

const router = express.Router()

router.use("/auth", require("./authRoutes"))
router.use("/users", require("./userRoutes"))
router.use("/suppliers", require("./supplierRoutes"))
router.use("/plants", require("./plantRoutes"))
router.use("/batches", require("./batchRoutes"))
router.use("/die-types", require("./dieTypeRoutes"))
router.use("/plate-types", require("./plateTypeRoutes"))
router.use("/process-templates", require("./processTemplateRoutes"))
router.use("/stages", require("./stageRoutes"))
router.use("/workstations", require("./workstationRoutes"))
router.use("/fail-reasons", require("./failReasonRoutes"))
router.use("/references", require("./referenceRoutes"))
router.use("/sections", require("./sectionRoutes"))
router.use("/jobs", require("./jobRoutes"))
router.use("/trace", require("./traceRoutes"))
router.use("/reports", require("./reportRoutes"))
router.use("/imported-dies", require("./importedDieRoutes"))
router.use("/audit-logs", require("./auditRoutes"))

module.exports = router
