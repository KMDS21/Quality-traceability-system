const express = require("express")
const controller = require("../controllers/authController")
const { authenticate } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { loginLimiter } = require("../middleware/rateLimit")
const { login, changePassword } = require("../validation/schemas")

const router = express.Router()

router.post("/login", loginLimiter, validate(login), controller.login)
router.get("/me", authenticate, controller.me)
router.patch("/password", authenticate, validate(changePassword), controller.changePassword)

module.exports = router
