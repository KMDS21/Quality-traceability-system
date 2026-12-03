const express = require("express")
const controller = require("../controllers/dieTypeController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { dieTypeCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.post("/", authorize("admin"), validate(dieTypeCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(dieTypeCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
