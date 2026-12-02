const express = require("express")
const controller = require("../controllers/auditController")
const { authenticate, authorize } = require("../middleware/auth")

const router = express.Router()

router.use(authenticate, authorize("admin"))

router.get("/", controller.list)

module.exports = router
