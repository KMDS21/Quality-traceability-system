const { request, app, db, reset, bearer, createJob } = require("./helpers")
const { ProcessStage } = db.models

describe("stage catalog API", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  test("lists stages in order with their workstation", async () => {
    const res = await request(app)
      .get("/api/stages")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.map((row) => row.name)).toEqual([
      "Roughing",
      "Machining",
      "Polishing",
    ])
    expect(res.body.data[0].workstation.name).toBe("Lathe 1")
  })

  test("creates a stage at the end when no order is given", async () => {
    const res = await request(app)
      .post("/api/stages")
      .set(bearer(base.adminToken))
      .send({ name: "Inspection", workstationId: base.cnc.id })
      .expect(201)
    expect(res.body.data.orderNo).toBe(4)
  })

  test("requires a workstation", async () => {
    const res = await request(app)
      .post("/api/stages")
      .set(bearer(base.adminToken))
      .send({ name: "No bench" })
      .expect(422)
    expect(res.body.error.details.map((item) => item.path)).toContain("workstationId")
  })

  test("updates a stage", async () => {
    const res = await request(app)
      .patch(`/api/stages/${base.stages[0].id}`)
      .set(bearer(base.adminToken))
      .send({ name: "Rough Turning" })
      .expect(200)
    expect(res.body.data.name).toBe("Rough Turning")
  })

  test("reorders every stage", async () => {
    const ids = base.stages.map((stage) => stage.id).reverse()
    const res = await request(app)
      .patch("/api/stages/reorder")
      .set(bearer(base.adminToken))
      .send({ ids })
      .expect(200)
    expect(res.body.data.map((row) => row.id)).toEqual(ids)
  })

  test("rejects a partial reorder", async () => {
    const res = await request(app)
      .patch("/api/stages/reorder")
      .set(bearer(base.adminToken))
      .send({ ids: [base.stages[0].id] })
      .expect(422)
    expect(res.body.error.message).toMatch(/every stage id/i)
  })

  test("refuses to reorder while a job is in progress", async () => {
    await createJob(base)
    const ids = base.stages.map((stage) => stage.id)
    const res = await request(app)
      .patch("/api/stages/reorder")
      .set(bearer(base.adminToken))
      .send({ ids })
      .expect(409)
    expect(res.body.error.message).toMatch(/in-progress jobs/i)
  })

  test("refuses to delete a stage used by a template", async () => {
    const res = await request(app)
      .delete(`/api/stages/${base.stages[0].id}`)
      .set(bearer(base.adminToken))
      .expect(409)
    expect(res.body.error.message).toMatch(/process templates/i)
  })

  test("refuses to delete the stage a job is waiting at", async () => {
    const stage = await ProcessStage.create({
      name: "Loose Stage",
      orderNo: 9,
      workstationId: base.lathe.id,
    })
    const job = await createJob(base)
    await db.models.JobStage.create({
      jobId: job.id,
      stageId: stage.id,
      orderNo: 4,
    })
    await db.models.Job.update(
      { currentStageId: stage.id },
      { where: { id: job.id } }
    )

    const res = await request(app)
      .delete(`/api/stages/${stage.id}`)
      .set(bearer(base.adminToken))
      .expect(409)
    expect(res.body.error.message).toMatch(/currently at this stage/i)
  })

  test("deletes an unused stage", async () => {
    const stage = await ProcessStage.create({
      name: "Unused Stage",
      orderNo: 10,
      workstationId: base.lathe.id,
    })
    await request(app)
      .delete(`/api/stages/${stage.id}`)
      .set(bearer(base.adminToken))
      .expect(200)
    expect(await ProcessStage.findByPk(stage.id)).toBeNull()
  })
})
