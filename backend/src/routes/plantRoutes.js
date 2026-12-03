const express = require("express")
const controller = require("../controllers/plantController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { plantCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.post("/", authorize("admin"), validate(plantCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(plantCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
