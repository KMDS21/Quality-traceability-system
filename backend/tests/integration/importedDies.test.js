const { request, app, db, reset, bearer } = require("./helpers")

const die = (overrides = {}) => ({
  refNo: "DIE-100",
  dieTypeId: null,
  supplierId: null,
  plantId: null,
  rackNumber: "R-1",
  receiveDate: "2026-01-15",
  quantity: 4,
  status: "received",
  ...overrides,
})

describe("imported die register API", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  test("requires an admin or manager", async () => {
    await request(app)
      .get("/api/imported-dies")
      .set(bearer(base.managerToken))
      .expect(200)

    await request(app)
      .get("/api/imported-dies")
      .set(bearer(base.adminToken))
      .expect(200)
  })

  test("creates a die and returns its related records", async () => {
    const res = await request(app)
      .post("/api/imported-dies")
      .set(bearer(base.managerToken))
      .send(
        die({
          dieTypeId: base.solidDieType.id,
          supplierId: base.supplierA.id,
          plantId: base.plantA.id,
        })
      )
      .expect(201)
    expect(res.body.data.refNo).toBe("DIE-100")
    expect(res.body.data.supplier.name).toBe("Alpha Metals")
    expect(res.body.data.dieType.name).toBe("Solid")
    expect(res.body.data.plant.name).toBe("Plant North")
  })

  test("rejects a payload without a reference number", async () => {
    const res = await request(app)
      .post("/api/imported-dies")
      .set(bearer(base.adminToken))
      .send(die({ refNo: "" }))
      .expect(422)
    expect(res.body.error.message).toBe("Validation failed")
  })

  test("filters by receive date range", async () => {
    await request(app)
      .post("/api/imported-dies")
      .set(bearer(base.adminToken))
      .send(die({ refNo: "DIE-JAN", receiveDate: "2026-01-15" }))
      .expect(201)
    await request(app)
      .post("/api/imported-dies")
      .set(bearer(base.adminToken))
      .send(die({ refNo: "DIE-FEB", receiveDate: "2026-02-15" }))
      .expect(201)

    const january = await request(app)
      .get("/api/imported-dies?from=2026-01-01&to=2026-01-31")
      .set(bearer(base.adminToken))
      .expect(200)
    expect(january.body.data.map((row) => row.refNo)).toEqual(["DIE-JAN"])

    const february = await request(app)
      .get("/api/imported-dies?from=2026-02-01")
      .set(bearer(base.adminToken))
      .expect(200)
    expect(february.body.data.map((row) => row.refNo)).toEqual(["DIE-FEB"])
  })

  test("searches by reference and rack", async () => {
    await request(app)
      .post("/api/imported-dies")
      .set(bearer(base.adminToken))
      .send(die({ refNo: "SEARCH-ME", rackNumber: "RACK-77" }))
      .expect(201)

    const res = await request(app)
      .get("/api/imported-dies?search=RACK-77")
      .set(bearer(base.adminToken))
      .expect(200)
    expect(res.body.data).toHaveLength(1)
    expect(res.body.data[0].refNo).toBe("SEARCH-ME")
  })

  test("updates and deletes a die", async () => {
    const created = await request(app)
      .post("/api/imported-dies")
      .set(bearer(base.adminToken))
      .send(die())
      .expect(201)

    const updated = await request(app)
      .patch(`/api/imported-dies/${created.body.data.id}`)
      .set(bearer(base.managerToken))
      .send({ status: "in_use", quantity: 2 })
      .expect(200)
    expect(updated.body.data.status).toBe("in_use")
    expect(updated.body.data.quantity).toBe(2)

    await request(app)
      .delete(`/api/imported-dies/${created.body.data.id}`)
      .set(bearer(base.managerToken))
      .expect(200)
    await request(app)
      .patch(`/api/imported-dies/${created.body.data.id}`)
      .set(bearer(base.managerToken))
      .send({ status: "lost" })
      .expect(404)
  })
})
