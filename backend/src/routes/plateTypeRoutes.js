const express = require("express")
const controller = require("../controllers/plateTypeController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { plateTypeCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.post("/", authorize("admin"), validate(plateTypeCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(plateTypeCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
