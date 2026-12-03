jest.mock("../../src/models", () => ({ User: { findByPk: jest.fn() } }))

const jwt = require("jsonwebtoken")
const config = require("../../src/config/env")
const { User } = require("../../src/models")
const { authenticate, authorize } = require("../../src/middleware/auth")

function reqWith(token) {
  return { headers: token ? { authorization: `Bearer ${token}` } : {} }
}

function runMiddleware(middleware, req) {
  return new Promise((resolve) => {
    const next = jest.fn((error) => resolve(error))
    middleware(req, {}, next)
  })
}

describe("auth middleware", () => {
  afterEach(() => jest.clearAllMocks())

  test("rejects a missing token", async () => {
    const error = await runMiddleware(authenticate, reqWith())
    expect(error.statusCode).toBe(401)
    expect(error.message).toMatch(/bearer token/)
  })

  test("rejects an invalid token", async () => {
    const error = await runMiddleware(authenticate, reqWith("not-a-token"))
    expect(error.statusCode).toBe(401)
    expect(error.message).toBe("Invalid token")
  })

  test("rejects an expired token", async () => {
    const token = jwt.sign({ sub: 1 }, config.jwt.secret, { expiresIn: -10 })
    const error = await runMiddleware(authenticate, reqWith(token))
    expect(error.statusCode).toBe(401)
    expect(error.message).toMatch(/expired/)
  })

  test("attaches the active user to the request", async () => {
    const user = { id: 5, role: "manager", isActive: true }
    User.findByPk.mockResolvedValue(user)
    const token = jwt.sign({ sub: 5 }, config.jwt.secret)
    const req = reqWith(token)
    const error = await runMiddleware(authenticate, req)
    expect(error).toBeUndefined()
    expect(req.user).toBe(user)
  })

  test("rejects an inactive or deleted account", async () => {
    User.findByPk.mockResolvedValue({ id: 5, isActive: false })
    const token = jwt.sign({ sub: 5 }, config.jwt.secret)
    const error = await runMiddleware(authenticate, reqWith(token))
    expect(error.statusCode).toBe(401)
    expect(error.message).toMatch(/inactive/)
  })

  describe("authorize", () => {
    test("requires an authenticated user", () => {
      const next = jest.fn()
      authorize("admin")({}, {}, next)
      expect(next.mock.calls[0][0].statusCode).toBe(401)
    })

    test("blocks the wrong role", () => {
      const next = jest.fn()
      authorize("admin")({ user: { role: "manager" } }, {}, next)
      expect(next.mock.calls[0][0].statusCode).toBe(403)
    })

    test("allows a matching role", () => {
      const next = jest.fn()
      authorize("admin", "manager")({ user: { role: "manager" } }, {}, next)
      expect(next).toHaveBeenCalledWith()
    })
  })
})
