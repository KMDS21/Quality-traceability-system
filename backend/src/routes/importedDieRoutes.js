const express = require("express")
const controller = require("../controllers/importedDieController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { importedDieCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate, authorize("admin"))

router.get("/", controller.list)
router.post("/", validate(importedDieCreate), controller.create)
router.patch("/:id", validate(importedDieCreate.partial()), controller.update)

module.exports = router
