const express = require("express")
const controller = require("../controllers/stageController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { stageCreate, stageReorder } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
// /reorder must be declared before /:id or Express captures "reorder" as an id.
router.patch("/reorder", authorize("admin"), validate(stageReorder), controller.reorder)
router.post("/", authorize("admin"), validate(stageCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(stageCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
