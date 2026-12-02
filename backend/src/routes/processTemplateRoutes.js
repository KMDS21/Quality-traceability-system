const express = require("express")
const controller = require("../controllers/processTemplateController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { processTemplateUpsert } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.get("/:id", controller.get)
router.put("/", authorize("admin"), validate(processTemplateUpsert), controller.save)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
