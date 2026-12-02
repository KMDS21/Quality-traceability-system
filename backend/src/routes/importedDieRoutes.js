const express = require("express")
const controller = require("../controllers/importedDieController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { importedDieCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

// Everyone signed in can read the register; only admins may change it.
router.get("/", authorize("admin", "manager"), controller.list)
router.post("/", authorize("admin"), validate(importedDieCreate), controller.create)
router.patch(
  "/:id",
  authorize("admin"),
  validate(importedDieCreate.partial()),
  controller.update
)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
