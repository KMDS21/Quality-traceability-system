const validate = require("../../src/middleware/validate")
const { login } = require("../../src/validation/schemas")

function run(schema, body) {
  const req = { body }
  const next = jest.fn()
  validate(schema, "body")(req, {}, next)
  return { req, next }
}

describe("validate middleware", () => {
  test("replaces the body with the parsed value", () => {
    const { req, next } = run(login, {
      email: "  admin@dtqs.com ",
      password: "secret",
      extra: "dropped",
    })
    expect(next).toHaveBeenCalledWith()
    expect(req.body).toEqual({ email: "admin@dtqs.com", password: "secret" })
  })

  test("rejects invalid input with a 422 and details", () => {
    const { next } = run(login, { email: "not-an-email", password: "" })
    const error = next.mock.calls[0][0]
    expect(error.statusCode).toBe(422)
    expect(error.message).toBe("Validation failed")
    expect(error.details.map((detail) => detail.path)).toEqual(
      expect.arrayContaining(["email", "password"])
    )
  })
})
