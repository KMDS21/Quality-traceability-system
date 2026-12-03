const express = require("express")
const controller = require("../controllers/sectionController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { sectionCreate, sectionAddDies, sectionUpdate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.get("/:id/report", controller.report)
router.get("/:id", controller.get)
router.post("/", authorize("admin", "manager"), validate(sectionCreate), controller.create)
router.post(
  "/:id/dies",
  authorize("admin", "manager"),
  validate(sectionAddDies),
  controller.addDies
)
router.patch(
  "/:id",
  authorize("admin", "manager"),
  validate(sectionUpdate),
  controller.update
)
router.delete("/:id", authorize("admin", "manager"), controller.remove)

module.exports = router
