const ApiError = require("../../src/utils/ApiError")

describe("ApiError", () => {
  test.each([
    ["badRequest", 400],
    ["unauthorized", 401],
    ["forbidden", 403],
    ["notFound", 404],
    ["conflict", 409],
    ["unprocessable", 422],
  ])("%s builds status %i", (factory, status) => {
    const error = ApiError[factory]("message", [{ path: "x" }])
    expect(error).toBeInstanceOf(Error)
    expect(error.statusCode).toBe(status)
    expect(error.message).toBe("message")
    if (status === 422) expect(error.details).toEqual([{ path: "x" }])
  })

  test("has default messages", () => {
    expect(ApiError.unauthorized().message).toBe("Authentication required")
    expect(ApiError.forbidden().message).toMatch(/do not have access/)
    expect(ApiError.notFound().message).toBe("Resource not found")
  })
})
