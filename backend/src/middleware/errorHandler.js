const { ZodError } = require("zod")
const {
  UniqueConstraintError,
  ValidationError,
  ForeignKeyConstraintError,
} = require("sequelize")
const ApiError = require("../utils/ApiError")
const config = require("../config/env")

function notFound(req, res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`))
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  let status = 500
  let message = "Something went wrong"
  let details = undefined

  if (error instanceof ApiError) {
    status = error.statusCode
    message = error.message
    details = error.details
  } else if (error instanceof ZodError) {
    status = 422
    message = "Validation failed"
    details = error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }))
  } else if (error instanceof UniqueConstraintError) {
    status = 409
    message = "That record already exists"
    details = error.errors.map((item) => item.message)
  } else if (error instanceof ForeignKeyConstraintError) {
    status = 422
    message = "A referenced record does not exist or is still in use"
  } else if (error instanceof ValidationError) {
    status = 422
    message = "Invalid data"
    details = error.errors.map((item) => item.message)
  } else if (error.type === "entity.parse.failed") {
    status = 400
    message = "Request body is not valid JSON"
  }

  if (status >= 500 && config.nodeEnv !== "test") {
    // eslint-disable-next-line no-console
    console.error(error)
  }

  const body = { error: { message } }
  if (details) body.error.details = details
  if (config.nodeEnv !== "production" && status >= 500) body.error.stack = error.stack

  res.status(status).json(body)
}

module.exports = { notFound, errorHandler }
