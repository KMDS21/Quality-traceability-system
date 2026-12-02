const express = require("express")
const controller = require("../controllers/userController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { userCreate, userUpdate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate, authorize("admin"))

router.get("/", controller.list)
router.post("/", validate(userCreate), controller.create)
router.patch("/:id", validate(userUpdate), controller.update)

module.exports = router
