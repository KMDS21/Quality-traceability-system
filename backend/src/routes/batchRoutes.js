const express = require("express")
const controller = require("../controllers/batchController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { batchCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.get("/:id", controller.get)
router.get("/:id/jobs", controller.jobs)
router.post("/", authorize("admin"), validate(batchCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(batchCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
