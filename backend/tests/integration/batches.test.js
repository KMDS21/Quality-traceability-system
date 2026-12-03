const { request, app, db, reset, bearer, createJob } = require("./helpers")
const { Job, MaterialBatch } = db.models

describe("raw material API", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  test("lists raw materials with their supplier", async () => {
    const res = await request(app)
      .get("/api/batches")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.meta.total).toBe(2)
    expect(res.body.data[0].supplier.name).toBe("Beta Alloys")
  })

  test("filters by supplier and search", async () => {
    const res = await request(app)
      .get(`/api/batches?supplierId=${base.supplierB.id}&search=DC53`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data).toHaveLength(1)
    expect(res.body.data[0].materialType).toBe("DC53 Steel")
  })

  test("returns a single raw material and 404s for unknown ids", async () => {
    const res = await request(app)
      .get(`/api/batches/${base.materialA.id}`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.materialType).toBe("H13 Steel")

    await request(app)
      .get("/api/batches/99999")
      .set(bearer(base.managerToken))
      .expect(404)
  })

  test("creates a raw material as admin", async () => {
    const res = await request(app)
      .post("/api/batches")
      .set(bearer(base.adminToken))
      .send({ supplierId: base.supplierA.id, materialType: "P20 Steel" })
      .expect(201)
    expect(res.body.data.supplier.name).toBe("Alpha Metals")
  })

  test("rejects a duplicate supplier + material pair", async () => {
    const res = await request(app)
      .post("/api/batches")
      .set(bearer(base.adminToken))
      .send({ supplierId: base.supplierA.id, materialType: "H13 Steel" })
      .expect(409)
    expect(res.body.error.message).toMatch(/already supplies/)
  })

  test("rejects a missing supplier", async () => {
    const res = await request(app)
      .post("/api/batches")
      .set(bearer(base.adminToken))
      .send({ supplierId: 99999, materialType: "Ghost Steel" })
      .expect(422)
    expect(res.body.error.message).toBe("Supplier does not exist")
  })

  test("managers cannot create raw materials", async () => {
    await request(app)
      .post("/api/batches")
      .set(bearer(base.managerToken))
      .send({ supplierId: base.supplierA.id, materialType: "Nope Steel" })
      .expect(403)
  })

  test("blocks changing supplier or material once a job uses it", async () => {
    await createJob(base, { materialBatchId: base.materialA.id })

    const changedMaterial = await request(app)
      .patch(`/api/batches/${base.materialA.id}`)
      .set(bearer(base.adminToken))
      .send({ materialType: "Other Steel" })
      .expect(422)
    expect(changedMaterial.body.error.message).toMatch(/cannot change/)

    const changedSupplier = await request(app)
      .patch(`/api/batches/${base.materialA.id}`)
      .set(bearer(base.adminToken))
      .send({ supplierId: base.supplierB.id })
      .expect(422)
    expect(changedSupplier.body.error.message).toMatch(/cannot change/)
  })

  test("allows editing remarks without an identity change", async () => {
    await createJob(base, { materialBatchId: base.materialA.id })
    const res = await request(app)
      .patch(`/api/batches/${base.materialA.id}`)
      .set(bearer(base.adminToken))
      .send({ remarks: "Handle with care" })
      .expect(200)
    expect(res.body.data.remarks).toBe("Handle with care")
  })

  test("lists a supplier's raw materials", async () => {
    const res = await request(app)
      .get(`/api/suppliers/${base.supplierA.id}/batches`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.supplier.name).toBe("Alpha Metals")
    expect(res.body.data.batches).toHaveLength(1)
  })

  test("lists the jobs that use a raw material", async () => {
    const job = await createJob(base, { materialBatchId: base.materialA.id })
    const res = await request(app)
      .get(`/api/batches/${base.materialA.id}/jobs`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.jobs.map((row) => row.jobNo)).toContain(job.jobNo)
  })

  test("deleting a raw material purges its jobs", async () => {
    const job = await createJob(base, { materialBatchId: base.materialA.id })
    const res = await request(app)
      .delete(`/api/batches/${base.materialA.id}`)
      .set(bearer(base.adminToken))
      .expect(200)
    expect(res.body.data.deletedJobs).toBe(1)
    expect(await Job.findByPk(job.id)).toBeNull()
    expect(await MaterialBatch.findByPk(base.materialA.id)).toBeNull()
  })
})
