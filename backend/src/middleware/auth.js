const jwt = require("jsonwebtoken")
const config = require("../config/env")
const ApiError = require("../utils/ApiError")
const userRepository = require("../repositories/userRepository")

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || ""
    const [scheme, token] = header.split(" ")
    if (scheme !== "Bearer" || !token) {
      throw ApiError.unauthorized("A bearer token is required")
    }

    const payload = jwt.verify(token, config.jwt.secret)
    const user = await userRepository.findById(payload.sub)
    if (!user || !user.isActive) {
      throw ApiError.unauthorized("Account is inactive or no longer exists")
    }

    req.user = user
    return next()
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return next(ApiError.unauthorized("Session expired, please sign in again"))
    }
    if (error.name === "JsonWebTokenError") {
      return next(ApiError.unauthorized("Invalid token"))
    }
    return next(error)
  }
}

function authorize(...roles) {
  return function roleGuard(req, res, next) {
    if (!req.user) return next(ApiError.unauthorized())
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden("This action requires the " + roles.join(" or ") + " role"))
    }
    return next()
  }
}

module.exports = { authenticate, authorize }
