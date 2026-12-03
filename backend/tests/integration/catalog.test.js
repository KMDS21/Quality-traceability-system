const { request, app, db, reset, bearer, createJob } = require("./helpers")
const { Job, Supplier, MaterialBatch } = db.models

describe("catalog APIs", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  describe("users", () => {
    test("managers cannot read or create users", async () => {
      await request(app)
        .get("/api/users")
        .set(bearer(base.managerToken))
        .expect(403)
      await request(app)
        .post("/api/users")
        .set(bearer(base.managerToken))
        .send({ name: "Nope", email: "nope@dtqs.test", password: "secret123" })
        .expect(403)
    })

    test("lists users without password hashes", async () => {
      const res = await request(app)
        .get("/api/users")
        .set(bearer(base.adminToken))
        .expect(200)
      expect(res.body.meta.total).toBe(2)
      expect(res.body.data.every((user) => !("passwordHash" in user))).toBe(true)
    })

    test("creates a manager and rejects a duplicate email", async () => {
      const res = await request(app)
        .post("/api/users")
        .set(bearer(base.adminToken))
        .send({ name: "Second Manager", email: "new@dtqs.test", password: "secret123" })
        .expect(201)
      expect(res.body.data.role).toBe("manager")

      const duplicate = await request(app)
        .post("/api/users")
        .set(bearer(base.adminToken))
        .send({ name: "Copy", email: "new@dtqs.test", password: "secret123" })
        .expect(409)
      expect(duplicate.body.error.message).toBe("That record already exists")
    })

    test("deactivates a user instead of deleting", async () => {
      const res = await request(app)
        .patch(`/api/users/${base.manager.id}`)
        .set(bearer(base.adminToken))
        .send({ isActive: false })
        .expect(200)
      expect(res.body.data.isActive).toBe(false)
    })

    test("refuses to deactivate the last active admin", async () => {
      const res = await request(app)
        .patch(`/api/users/${base.admin.id}`)
        .set(bearer(base.adminToken))
        .send({ isActive: false })
        .expect(422)
      expect(res.body.error.message).toMatch(/last active admin/i)
    })

    test("404s for an unknown user", async () => {
      await request(app)
        .patch("/api/users/99999")
        .set(bearer(base.adminToken))
        .send({ name: "Ghost" })
        .expect(404)
    })
  })

  describe("suppliers", () => {
    test("requires authentication", async () => {
      await request(app).get("/api/suppliers").expect(401)
    })

    test("lists suppliers and creates one as admin", async () => {
      const list = await request(app)
        .get("/api/suppliers")
        .set(bearer(base.managerToken))
        .expect(200)
      expect(list.body.meta.total).toBe(2)

      const res = await request(app)
        .post("/api/suppliers")
        .set(bearer(base.adminToken))
        .send({ name: "Gamma Metals" })
        .expect(201)
      expect(res.body.data.name).toBe("Gamma Metals")
    })

    test("managers cannot create suppliers", async () => {
      await request(app)
        .post("/api/suppliers")
        .set(bearer(base.managerToken))
        .send({ name: "Nope Metals" })
        .expect(403)
    })

    test("deleting a supplier removes its raw materials and jobs", async () => {
      const supplier = await Supplier.create({ name: "Cascade Metals" })
      const batch = await MaterialBatch.create({
        supplierId: supplier.id,
        materialType: "Cascade Steel",
      })
      const job = await createJob(base, { materialBatchId: batch.id })

      const res = await request(app)
        .delete(`/api/suppliers/${supplier.id}`)
        .set(bearer(base.adminToken))
        .expect(200)

      expect(res.body.data).toEqual({
        id: supplier.id,
        deletedBatches: 1,
        deletedJobs: 1,
      })
      expect(await Job.findByPk(job.id)).toBeNull()
      expect(await MaterialBatch.findByPk(batch.id)).toBeNull()
    })

    test("404s for an unknown supplier", async () => {
      await request(app)
        .patch("/api/suppliers/99999")
        .set(bearer(base.adminToken))
        .send({ name: "Ghost" })
        .expect(404)
    })
  })

  describe("plants", () => {
    test("creates, updates and deletes a plant", async () => {
      const created = await request(app)
        .post("/api/plants")
        .set(bearer(base.adminToken))
        .send({ name: "Plant West", location: "West" })
        .expect(201)
      const id = created.body.data.id

      const updated = await request(app)
        .patch(`/api/plants/${id}`)
        .set(bearer(base.adminToken))
        .send({ location: "North West" })
        .expect(200)
      expect(updated.body.data.location).toBe("North West")

      await request(app)
        .delete(`/api/plants/${id}`)
        .set(bearer(base.adminToken))
        .expect(200)
      await request(app)
        .get("/api/plants")
        .set(bearer(base.adminToken))
        .expect(200)
    })

    test("deleting a plant purges its jobs", async () => {
      const job = await createJob(base, { plantId: base.plantB.id })
      const res = await request(app)
        .delete(`/api/plants/${base.plantB.id}`)
        .set(bearer(base.adminToken))
        .expect(200)
      expect(res.body.data.deletedJobs).toBe(1)
      expect(await Job.findByPk(job.id)).toBeNull()
    })
  })

  describe("die types", () => {
    test("creates, updates and deletes an unused die type", async () => {
      const created = await request(app)
        .post("/api/die-types")
        .set(bearer(base.adminToken))
        .send({ name: "Test Die Type" })
        .expect(201)
      const id = created.body.data.id

      const updated = await request(app)
        .patch(`/api/die-types/${id}`)
        .set(bearer(base.adminToken))
        .send({ isActive: false })
        .expect(200)
      expect(updated.body.data.isActive).toBe(false)

      await request(app)
        .delete(`/api/die-types/${id}`)
        .set(bearer(base.adminToken))
        .expect(200)
      expect(await db.models.DieType.findByPk(id)).toBeNull()
    })
  })

  describe("plate types", () => {
    test("lists plate types for a die type", async () => {
      const res = await request(app)
        .get(`/api/plate-types?dieTypeId=${base.solidDieType.id}`)
        .set(bearer(base.managerToken))
        .expect(200)
      expect(res.body.data.map((row) => row.name)).toEqual([
        "Solid Die",
        "Feeder",
        "Backer",
      ])
      expect(res.body.data[0].dieType.name).toBe("Solid")
    })

    test("creates, renames and deletes a plate type", async () => {
      const created = await request(app)
        .post("/api/plate-types")
        .set(bearer(base.adminToken))
        .send({ dieTypeId: base.solidDieType.id, name: "Test Plate" })
        .expect(201)

      const updated = await request(app)
        .patch(`/api/plate-types/${created.body.data.id}`)
        .set(bearer(base.adminToken))
        .send({ name: "Renamed Plate" })
        .expect(200)
      expect(updated.body.data.name).toBe("Renamed Plate")

      await request(app)
        .delete(`/api/plate-types/${created.body.data.id}`)
        .set(bearer(base.adminToken))
        .expect(200)
    })

    test("refuses to delete a plate type with templates", async () => {
      const res = await request(app)
        .delete(`/api/plate-types/${base.solidPlate.id}`)
        .set(bearer(base.adminToken))
        .expect(409)
      expect(res.body.error.message).toMatch(/process templates/i)
    })

    test("rejects a duplicate name for the same die type", async () => {
      await request(app)
        .post("/api/plate-types")
        .set(bearer(base.adminToken))
        .send({ dieTypeId: base.solidDieType.id, name: "solid die" })
        .expect(409)
    })
  })

  describe("workstations", () => {
    test("creates, updates and deletes a workstation", async () => {
      const created = await request(app)
        .post("/api/workstations")
        .set(bearer(base.adminToken))
        .send({ name: "Press 9", location: "Bay 2" })
        .expect(201)

      const updated = await request(app)
        .patch(`/api/workstations/${created.body.data.id}`)
        .set(bearer(base.adminToken))
        .send({ location: "Bay 3" })
        .expect(200)
      expect(updated.body.data.location).toBe("Bay 3")

      await request(app)
        .delete(`/api/workstations/${created.body.data.id}`)
        .set(bearer(base.adminToken))
        .expect(200)
    })

    test("managers cannot create workstations", async () => {
      await request(app)
        .post("/api/workstations")
        .set(bearer(base.managerToken))
        .send({ name: "Press 10" })
        .expect(403)
    })
  })

  describe("fail reasons", () => {
    test("creates, updates, lists and deletes a fail reason", async () => {
      const created = await request(app)
        .post("/api/fail-reasons")
        .set(bearer(base.adminToken))
        .send({ name: "Cracked edge" })
        .expect(201)

      const updated = await request(app)
        .patch(`/api/fail-reasons/${created.body.data.id}`)
        .set(bearer(base.adminToken))
        .send({ isActive: false })
        .expect(200)
      expect(updated.body.data.isActive).toBe(false)

      const active = await request(app)
        .get("/api/fail-reasons")
        .set(bearer(base.adminToken))
        .expect(200)
      expect(active.body.data.map((row) => row.name)).not.toContain("Cracked edge")

      const all = await request(app)
        .get("/api/fail-reasons?includeInactive=true")
        .set(bearer(base.adminToken))
        .expect(200)
      expect(all.body.data.map((row) => row.name)).toContain("Cracked edge")

      await request(app)
        .delete(`/api/fail-reasons/${created.body.data.id}`)
        .set(bearer(base.adminToken))
        .expect(200)
    })
  })
})
