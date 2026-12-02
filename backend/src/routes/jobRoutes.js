const express = require("express")
const controller = require("../controllers/jobController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { jobCreate, jobAction, jobUpdate, jobStagesUpdate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
// /options must be declared before /:id.
router.get("/options", controller.options)
router.get("/:id", controller.get)
router.post("/", authorize("admin", "manager"), validate(jobCreate), controller.create)
router.patch("/:id", validate(jobUpdate), controller.update)
router.patch(
  "/:id/stages",
  authorize("admin", "manager"),
  validate(jobStagesUpdate),
  controller.updateStages
)
router.post(
  "/:id/stages/current",
  authorize("admin", "manager"),
  validate(jobAction),
  controller.act
)

module.exports = router
