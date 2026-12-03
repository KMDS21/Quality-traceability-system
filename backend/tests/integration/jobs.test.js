const { request, app, db, reset, bearer, createJob } = require("./helpers")
const { Job } = db.models

function act(base, jobId, body, token = base.managerToken) {
  return request(app)
    .post(`/api/jobs/${jobId}/stages/current`)
    .set(bearer(token))
    .send(body)
}

describe("jobs API", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  test("creates a standalone job with its stage snapshot", async () => {
    const job = await createJob(base, { jobNo: "JOB-100" })
    expect(job.status).toBe("in_progress")
    expect(job.currentStage.name).toBe("Roughing")
    expect(job.stageSequence.map((row) => row.stage.name)).toEqual([
      "Roughing",
      "Machining",
      "Polishing",
    ])
    expect(job.templateId).toBe(base.template.id)
  })

  test("rejects a duplicate job number", async () => {
    await createJob(base, { jobNo: "JOB-101" })
    const res = await request(app)
      .post("/api/jobs")
      .set(bearer(base.adminToken))
      .send({
        jobNo: "JOB-101",
        dieTypeId: base.solidDieType.id,
        plateTypeId: base.solidPlate.id,
        plantId: base.plantA.id,
        materialBatchId: base.materialA.id,
      })
      .expect(409)
    expect(res.body.error.message).toMatch(/already exists/)
  })

  test("rejects a plate type with no template", async () => {
    const res = await request(app)
      .post("/api/jobs")
      .set(bearer(base.adminToken))
      .send({
        jobNo: "JOB-102",
        dieTypeId: base.solidDieType.id,
        plateTypeId: base.feeder.id,
        plantId: base.plantA.id,
        materialBatchId: base.materialA.id,
      })
      .expect(422)
    expect(res.body.error.message).toMatch(/No process template/)
  })

  test("rejects incomplete payloads", async () => {
    const res = await request(app)
      .post("/api/jobs")
      .set(bearer(base.adminToken))
      .send({ jobNo: "" })
      .expect(422)
    expect(res.body.error.message).toBe("Validation failed")
  })

  test("lists jobs with status, search and pagination", async () => {
    await createJob(base, { jobNo: "JOB-ALPHA" })
    const second = await createJob(base, { jobNo: "JOB-BETA" })
    await act(base, second.id, { result: "fail", failReasonId: base.failReason.id })

    const all = await request(app)
      .get("/api/jobs")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(all.body.meta.total).toBe(2)

    const failed = await request(app)
      .get("/api/jobs?status=failed")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(failed.body.data.map((row) => row.jobNo)).toEqual(["JOB-BETA"])

    const search = await request(app)
      .get("/api/jobs?search=ALPHA")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(search.body.data.map((row) => row.jobNo)).toEqual(["JOB-ALPHA"])

    const paged = await request(app)
      .get("/api/jobs?limit=1&page=2")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(paged.body.data).toHaveLength(1)
    expect(paged.body.meta).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 })
  })

  test("caps the page size at 100", async () => {
    const res = await request(app)
      .get("/api/jobs?limit=5000")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.meta.limit).toBe(100)
  })

  test("returns filter options", async () => {
    const res = await request(app)
      .get("/api/jobs/options")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.batches).toHaveLength(2)
    expect(res.body.data.plants).toHaveLength(2)
    expect(res.body.data.dieTypes.map((row) => row.name)).toEqual(["Hollow", "Solid"])
  })

  test("gets a job and 404s for unknown ids", async () => {
    const job = await createJob(base)
    const res = await request(app)
      .get(`/api/jobs/${job.id}`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.jobNo).toBe(job.jobNo)
    expect(res.body.data.createdBy).toBe(base.admin.id)

    await request(app)
      .get("/api/jobs/99999")
      .set(bearer(base.managerToken))
      .expect(404)
  })

  test("passing a stage moves to the next one", async () => {
    const job = await createJob(base)
    const res = await act(base, job.id, { result: "pass" }).expect(200)
    expect(res.body.data.currentStage.name).toBe("Machining")
    expect(res.body.data.logs).toHaveLength(1)
    expect(res.body.data.logs[0].result).toBe("pass")
  })

  test("the final pass requires a hardness value", async () => {
    const job = await createJob(base)
    await act(base, job.id, { result: "pass" }).expect(200)
    await act(base, job.id, { result: "pass" }).expect(200)

    const missing = await act(base, job.id, { result: "pass" }).expect(422)
    expect(missing.body.error.message).toMatch(/final hardness/)

    const done = await act(base, job.id, { result: "pass", hardness: "60 HRC" }).expect(200)
    expect(done.body.data.status).toBe("completed")
    expect(done.body.data.hardness).toBe("60 HRC")
    expect(done.body.data.finishedAt).toBeTruthy()
  })

  test("failing requires an active reason", async () => {
    const job = await createJob(base)
    const missing = await act(base, job.id, { result: "fail" }).expect(422)
    expect(missing.body.error.message).toMatch(/fail reason is required/i)

    const unknown = await act(base, job.id, {
      result: "fail",
      failReasonId: 99999,
    }).expect(422)
    expect(unknown.body.error.message).toMatch(/does not exist or is inactive/)

    const failed = await act(base, job.id, {
      result: "fail",
      failReasonId: base.failReason.id,
      note: "Chipped",
    }).expect(200)
    expect(failed.body.data.status).toBe("failed")
    expect(failed.body.data.logs[0].failReason.name).toBe("Out of tolerance")
  })

  test("rejects a finish time before the stage started", async () => {
    const job = await createJob(base)
    const res = await act(base, job.id, {
      result: "pass",
      completedAt: "2000-01-01T00:00:00.000Z",
    }).expect(422)
    expect(res.body.error.message).toMatch(/before the stage started/)
  })

  test("rejects a finish time in the future", async () => {
    const job = await createJob(base)
    const res = await act(base, job.id, {
      result: "pass",
      completedAt: "2999-01-01T00:00:00.000Z",
    }).expect(422)
    expect(res.body.error.message).toMatch(/cannot be in the future/)
  })

  test("rejects an invalid finish time", async () => {
    const job = await createJob(base)
    const res = await act(base, job.id, {
      result: "pass",
      completedAt: "not-a-date",
    }).expect(422)
    expect(res.body.error.message).toMatch(/not a valid date/)
  })

  test("cannot act on a finished job", async () => {
    const job = await createJob(base)
    await act(base, job.id, { result: "fail", failReasonId: base.failReason.id }).expect(
      200
    )
    const res = await act(base, job.id, { result: "pass" }).expect(409)
    expect(res.body.error.message).toMatch(/no longer in progress/)
  })

  test("managers can rename notes but only admins can correct a job number", async () => {
    const job = await createJob(base)

    const notes = await request(app)
      .patch(`/api/jobs/${job.id}`)
      .set(bearer(base.managerToken))
      .send({ notes: "Rework" })
      .expect(200)
    expect(notes.body.data.notes).toBe("Rework")

    const forbidden = await request(app)
      .patch(`/api/jobs/${job.id}`)
      .set(bearer(base.managerToken))
      .send({ jobNo: "JOB-RENAMED" })
      .expect(403)
    expect(forbidden.body.error.message).toMatch(/Only an Admin/)

    const renamed = await request(app)
      .patch(`/api/jobs/${job.id}`)
      .set(bearer(base.adminToken))
      .send({ jobNo: "JOB-RENAMED" })
      .expect(200)
    expect(renamed.body.data.jobNo).toBe("JOB-RENAMED")
  })

  test("a template job cannot have its stage sequence changed", async () => {
    const job = await createJob(base)
    const res = await request(app)
      .patch(`/api/jobs/${job.id}/stages`)
      .set(bearer(base.adminToken))
      .send({ stageIds: base.stages.map((stage) => stage.id), reason: "Reorder" })
      .expect(409)
    expect(res.body.error.message).toMatch(/fixed process template/)
  })

  test("audit logs record stage actions", async () => {
    const job = await createJob(base)
    await act(base, job.id, { result: "pass" }).expect(200)
    const logs = await request(app)
      .get(`/api/audit-logs?entity=job&entityId=${job.id}`)
      .set(bearer(base.adminToken))
      .expect(200)
    expect(logs.body.data.map((row) => row.action)).toEqual(
      expect.arrayContaining(["create", "stage_action"])
    )
  })
})
