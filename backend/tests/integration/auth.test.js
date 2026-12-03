const { request, app, db, reset } = require("./helpers")
const { User } = db.models

describe("auth API", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  test("GET /health is public", async () => {
    const res = await request(app).get("/health").expect(200)
    expect(res.body.status).toBe("ok")
    expect(typeof res.body.time).toBe("string")
  })

  test("rejects a request without a token", async () => {
    const res = await request(app).get("/api/auth/me").expect(401)
    expect(res.body.error.message).toMatch(/bearer token/i)
  })

  test("rejects an invalid token", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer nope")
      .expect(401)
    expect(res.body.error.message).toBe("Invalid token")
  })

  test("signs in with valid credentials and never leaks the hash", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ADMIN@DTQS.TEST", password: base.password })
      .expect(200)

    expect(res.body.data.token).toEqual(expect.any(String))
    expect(res.body.data.user.email).toBe("admin@dtqs.test")
    expect(res.body.data.user.passwordHash).toBeUndefined()
    expect(res.body.data.user.password_hash).toBeUndefined()
  })

  test("rejects a wrong password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@dtqs.test", password: "wrong-password" })
      .expect(401)
    expect(res.body.error.message).toBe("Invalid email or password")
  })

  test("rejects an unknown email with the same message", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@dtqs.test", password: "secret123" })
      .expect(401)
    expect(res.body.error.message).toBe("Invalid email or password")
  })

  test("rejects an invalid payload", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "not-an-email", password: "" })
      .expect(422)
    expect(res.body.error.message).toBe("Validation failed")
    expect(res.body.error.details.map((item) => item.path)).toEqual(
      expect.arrayContaining(["email", "password"])
    )
  })

  test("refuses a deactivated account", async () => {
    await User.update({ isActive: false }, { where: { email: "manager@dtqs.test" } })
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "manager@dtqs.test", password: base.password })
      .expect(403)
    expect(res.body.error.message).toMatch(/deactivated/)
  })

  test("returns the signed-in user", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${base.managerToken}`)
      .expect(200)
    expect(res.body.data.user.email).toBe("manager@dtqs.test")
    expect(res.body.data.user.passwordHash).toBeUndefined()
  })

  test("changing the password requires the current one", async () => {
    const res = await request(app)
      .patch("/api/auth/password")
      .set("Authorization", `Bearer ${base.managerToken}`)
      .send({ currentPassword: "nope", newPassword: "new-secret-123" })
      .expect(400)
    expect(res.body.error.message).toMatch(/current password/i)
  })

  test("changes the password and the new one works", async () => {
    await request(app)
      .patch("/api/auth/password")
      .set("Authorization", `Bearer ${base.managerToken}`)
      .send({ currentPassword: base.password, newPassword: "new-secret-123" })
      .expect(200)

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "manager@dtqs.test", password: "new-secret-123" })
      .expect(200)
    expect(res.body.data.user.role).toBe("manager")
  })
})
