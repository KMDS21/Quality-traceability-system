const express = require("express")
const controller = require("../controllers/reportController")
const { authenticate } = require("../middleware/auth")

const router = express.Router()

router.use(authenticate)

router.get("/supplier-failure", controller.supplierFailure)
router.get("/batch-failure", controller.batchFailure)
router.get("/stage-failure", controller.stageFailure)
router.get("/reasons", controller.reasonFailure)
router.get("/dashboard", controller.dashboard)

module.exports = router
