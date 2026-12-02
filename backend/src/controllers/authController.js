const asyncHandler = require("../utils/asyncHandler")
const authService = require("../services/authService")

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body)
  res.json({ data: result })
})

const me = asyncHandler(async (req, res) => {
  res.json({ data: { user: req.user } })
})

const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(req.user.id, req.body)
  res.json({ data: result })
})

module.exports = { login, me, changePassword }
