const { request, app, db, reset, bearer } = require("./helpers")
const { ProcessTemplate } = db.models

describe("process template API", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  test("lists templates with plate type and ordered stages", async () => {
    const res = await request(app)
      .get("/api/process-templates")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data).toHaveLength(2)
    const solid = res.body.data.find((row) => row.plateType.name === "Solid Die")
    expect(solid.stages.map((row) => row.stage.name)).toEqual([
      "Roughing",
      "Machining",
      "Polishing",
    ])
  })

  test("filters by plate type and complexity", async () => {
    const res = await request(app)
      .get(`/api/process-templates?plateTypeId=${base.mandrel.id}&complexity=simple`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data).toHaveLength(1)
  })

  test("gets a template and 404s for unknown ids", async () => {
    const res = await request(app)
      .get(`/api/process-templates/${base.template.id}`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.plateType.name).toBe("Solid Die")

    await request(app)
      .get("/api/process-templates/99999")
      .set(bearer(base.managerToken))
      .expect(404)
  })

  test("creates a template for a plate without complexity", async () => {
    const res = await request(app)
      .put("/api/process-templates")
      .set(bearer(base.adminToken))
      .send({
        plateTypeId: base.feeder.id,
        stages: [
          { stageId: base.stages[0].id, plannedHours: 2.5 },
          { stageId: base.stages[1].id, plannedHours: 4 },
        ],
      })
      .expect(200)
    expect(res.body.data.complexity).toBe("none")
    expect(res.body.data.stages.map((row) => Number(row.plannedHours))).toEqual([2.5, 4])
  })

  test("saving again replaces the stage list", async () => {
    const res = await request(app)
      .put("/api/process-templates")
      .set(bearer(base.adminToken))
      .send({
        plateTypeId: base.solidPlate.id,
        stages: [{ stageId: base.stages[2].id, plannedHours: 1 }],
      })
      .expect(200)
    expect(res.body.data.id).toBe(base.template.id)
    expect(res.body.data.stages).toHaveLength(1)
    expect(res.body.data.stages[0].stage.name).toBe("Polishing")
  })

  test("requires a complexity for plates that have variants", async () => {
    const res = await request(app)
      .put("/api/process-templates")
      .set(bearer(base.adminToken))
      .send({
        plateTypeId: base.mandrel.id,
        stages: [{ stageId: base.stages[0].id, plannedHours: 1 }],
      })
      .expect(422)
    expect(res.body.error.message).toMatch(/Simple, Medium or Complex/)
  })

  test("rejects a complexity on plates without variants", async () => {
    const res = await request(app)
      .put("/api/process-templates")
      .set(bearer(base.adminToken))
      .send({
        plateTypeId: base.feeder.id,
        complexity: "simple",
        stages: [{ stageId: base.stages[0].id, plannedHours: 1 }],
      })
      .expect(422)
    expect(res.body.error.message).toMatch(/single process/)
  })

  test("rejects duplicate and unknown stages", async () => {
    await request(app)
      .put("/api/process-templates")
      .set(bearer(base.adminToken))
      .send({
        plateTypeId: base.feeder.id,
        stages: [
          { stageId: base.stages[0].id, plannedHours: 1 },
          { stageId: base.stages[0].id, plannedHours: 2 },
        ],
      })
      .expect(422)

    await request(app)
      .put("/api/process-templates")
      .set(bearer(base.adminToken))
      .send({
        plateTypeId: base.feeder.id,
        stages: [{ stageId: 99999, plannedHours: 1 }],
      })
      .expect(422)
  })

  test("requires at least one stage", async () => {
    const res = await request(app)
      .put("/api/process-templates")
      .set(bearer(base.adminToken))
      .send({ plateTypeId: base.feeder.id, stages: [] })
      .expect(422)
    expect(res.body.error.message).toBe("Validation failed")
  })

  test("managers cannot save or delete templates", async () => {
    await request(app)
      .put("/api/process-templates")
      .set(bearer(base.managerToken))
      .send({
        plateTypeId: base.feeder.id,
        stages: [{ stageId: base.stages[0].id, plannedHours: 1 }],
      })
      .expect(403)

    await request(app)
      .delete(`/api/process-templates/${base.mandrelTemplate.id}`)
      .set(bearer(base.managerToken))
      .expect(403)
  })

  test("deletes a template", async () => {
    await request(app)
      .delete(`/api/process-templates/${base.mandrelTemplate.id}`)
      .set(bearer(base.adminToken))
      .expect(200)
    expect(await ProcessTemplate.findByPk(base.mandrelTemplate.id)).toBeNull()
  })
})
