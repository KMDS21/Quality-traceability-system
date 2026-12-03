const express = require("express")
const controller = require("../controllers/referenceController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { referenceCreate, referenceUpdate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.post("/", authorize("admin", "manager"), validate(referenceCreate), controller.create)
router.patch(
  "/:id",
  authorize("admin", "manager"),
  validate(referenceUpdate),
  controller.update
)
router.delete("/:id", authorize("admin", "manager"), controller.remove)

module.exports = router
