const ApiError = require("../utils/ApiError")

/**
 * Validates a request part against a Zod schema and replaces it with the parsed
 * (typed, stripped) value. Keeps controllers free of parsing noise.
 */
function validate(schema, source = "body") {
  return function validationMiddleware(req, res, next) {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }))
      return next(ApiError.unprocessable("Validation failed", details))
    }
    req[source] = result.data
    return next()
  }
}

module.exports = validate
