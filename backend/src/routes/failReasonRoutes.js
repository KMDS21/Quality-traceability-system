const express = require("express")
const controller = require("../controllers/failReasonController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { failReasonCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.post("/", authorize("admin"), validate(failReasonCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(failReasonCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
