const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const config = require("../config/env")
const { User } = require("../models")
const ApiError = require("../utils/ApiError")

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  })
}

async function login({ email, password }) {
  const user = await User.findOne({ where: { email: String(email).toLowerCase() } })
  if (!user) throw ApiError.unauthorized("Invalid email or password")
  if (!user.isActive) throw ApiError.forbidden("This account has been deactivated")

  const matches = await bcrypt.compare(password, user.passwordHash)
  if (!matches) throw ApiError.unauthorized("Invalid email or password")

  return { token: signToken(user), user }
}

async function me(userId) {
  const user = await User.findByPk(userId)
  if (!user) throw ApiError.unauthorized("Account no longer exists")
  return user
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findByPk(userId)
  if (!user) throw ApiError.unauthorized("Account no longer exists")

  const matches = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!matches) throw ApiError.badRequest("Current password is incorrect")

  user.passwordHash = await bcrypt.hash(newPassword, config.bcryptRounds)
  await user.save()
  return { changed: true }
}

module.exports = { login, me, changePassword, signToken }
