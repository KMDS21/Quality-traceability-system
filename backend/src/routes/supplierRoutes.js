const express = require("express")
const controller = require("../controllers/supplierController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { supplierCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

router.get("/", controller.list)
router.get("/:id/batches", controller.batches)
router.post("/", authorize("admin"), validate(supplierCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(supplierCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router
