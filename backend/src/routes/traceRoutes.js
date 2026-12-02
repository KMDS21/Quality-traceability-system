const express = require("express")
const controller = require("../controllers/traceController")
const { authenticate } = require("../middleware/auth")

const router = express.Router()

router.use(authenticate)

router.get("/job/:jobNo", controller.job)
router.get("/batch/:batchNo", controller.batch)
router.get("/supplier/:id", controller.supplier)

module.exports = router
