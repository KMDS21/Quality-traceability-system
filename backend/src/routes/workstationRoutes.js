const express = require("express")
const controller = require("../controllers/workstationController")
const { authenticate, authorize } = require("../middleware/auth")
const validate = require("../middleware/validate")
const { workstationCreate } = require("../validation/schemas")

const router = express.Router()

router.use(authenticate)

// Any signed-in user can read the list (the stage form needs it); only admins
// may create or edit workstations.
router.get("/", controller.list)
router.post("/", authorize("admin"), validate(workstationCreate), controller.create)
router.patch("/:id", authorize("admin"), validate(workstationCreate.partial()), controller.update)
router.delete("/:id", authorize("admin"), controller.remove)

module.exports = router