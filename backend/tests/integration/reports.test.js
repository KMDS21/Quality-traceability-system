const { request, app, reset, bearer, createJob } = require("./helpers")

async function finishJob(base, jobId) {
  const act = (body) =>
    request(app)
      .post(`/api/jobs/${jobId}/stages/current`)
      .set(bearer(base.managerToken))
      .send(body)
  await act({ result: "pass" }).expect(200)
  await act({ result: "pass" }).expect(200)
  await act({ result: "pass", hardness: "58 HRC" }).expect(200)
}

describe("report and trace APIs", () => {
  let base
  let completed
  let failed

  beforeEach(async () => {
    base = await reset()
    completed = await createJob(base, { jobNo: "JOB-OK" })
    failed = await createJob(base, { jobNo: "JOB-BAD" })
    await finishJob(base, completed.id)
    await request(app)
      .post(`/api/jobs/${failed.id}/stages/current`)
      .set(bearer(base.managerToken))
      .send({ result: "fail", failReasonId: base.failReason.id })
      .expect(200)
  })

  test("supplier failure totals finished, failed and rate", async () => {
    const res = await request(app)
      .get("/api/reports/supplier-failure")
      .set(bearer(base.managerToken))
      .expect(200)
    const alpha = res.body.data.find((row) => row.name === "Alpha Metals")
    const beta = res.body.data.find((row) => row.name === "Beta Alloys")

    expect(alpha.finished_jobs).toBe(2)
    expect(alpha.failed_jobs).toBe(1)
    expect(alpha.in_progress_jobs).toBe(0)
    expect(alpha.failure_rate).toBe(50)
    expect(beta.failure_rate).toBeNull()
  })

  test("raw material failure totals per batch", async () => {
    const res = await request(app)
      .get("/api/reports/batch-failure")
      .set(bearer(base.managerToken))
      .expect(200)
    const h13 = res.body.data.find((row) => row.material_type === "H13 Steel")
    expect(h13.finished_jobs).toBe(2)
    expect(h13.failed_jobs).toBe(1)
    expect(h13.failure_rate).toBe(50)
  })

  test("stage failure counts every action", async () => {
    const res = await request(app)
      .get("/api/reports/stage-failure")
      .set(bearer(base.managerToken))
      .expect(200)
    const roughing = res.body.data.find((row) => row.name === "Roughing")
    const machining = res.body.data.find((row) => row.name === "Machining")
    expect(roughing.total_actions).toBe(2)
    expect(roughing.failed_actions).toBe(1)
    expect(roughing.failure_rate).toBe(50)
    expect(machining.total_actions).toBe(1)
    expect(machining.failure_rate).toBe(0)
  })

  test("reason failure counts failures per reason", async () => {
    const res = await request(app)
      .get("/api/reports/reasons")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data).toContainEqual(
      expect.objectContaining({ name: "Out of tolerance", failures: 1 })
    )
  })

  test("dashboard summarises jobs and waiting stages", async () => {
    const res = await request(app)
      .get("/api/reports/dashboard")
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.jobs).toEqual({
      inProgress: 0,
      completed: 1,
      failed: 1,
      total: 2,
    })
    expect(res.body.data.waiting).toHaveLength(3)
    expect(res.body.data.waiting.every((row) => row.jobs === 0)).toBe(true)
    expect(res.body.data.activeBatches).toBe(2)
    expect(res.body.data.importedDies).toBe(0)
  })

  test("report filters accept a date range and plant", async () => {
    const today = new Date().toISOString().slice(0, 10)
    const res = await request(app)
      .get(`/api/reports/supplier-failure?from=${today}&to=${today}`)
      .set(bearer(base.managerToken))
      .expect(200)
    const alpha = res.body.data.find((row) => row.name === "Alpha Metals")
    expect(alpha.finished_jobs).toBe(2)

    const otherPlant = await request(app)
      .get(`/api/reports/supplier-failure?plantId=${base.plantB.id}`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(otherPlant.body.data.find((row) => row.name === "Alpha Metals").finished_jobs).toBe(
      0
    )
  })

  test("audit logs are admin-only", async () => {
    await request(app)
      .get("/api/audit-logs")
      .set(bearer(base.managerToken))
      .expect(403)

    const res = await request(app)
      .get("/api/audit-logs?entity=job")
      .set(bearer(base.adminToken))
      .expect(200)
    expect(res.body.meta.total).toBeGreaterThan(0)
  })

  test("trace by job number returns its history", async () => {
    const res = await request(app)
      .get(`/api/trace/job/${failed.jobNo}`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.job.jobNo).toBe(failed.jobNo)
    expect(res.body.data.stages).toHaveLength(1)
    expect(res.body.data.failure.result).toBe("fail")
    expect(res.body.data.supplier.name).toBe("Alpha Metals")

    await request(app)
      .get("/api/trace/job/NOPE")
      .set(bearer(base.managerToken))
      .expect(404)
  })

  test("trace by raw material summarises its jobs", async () => {
    const res = await request(app)
      .get(`/api/trace/batch/${base.materialA.id}`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.summary.total).toBe(2)
    expect(res.body.data.summary.failed).toBe(1)
    expect(res.body.data.summary.finished).toBe(2)
    expect(res.body.data.summary.failureRate).toBe(50)
  })

  test("trace by supplier enriches its raw materials", async () => {
    const res = await request(app)
      .get(`/api/trace/supplier/${base.supplierA.id}`)
      .set(bearer(base.managerToken))
      .expect(200)
    expect(res.body.data.supplier.name).toBe("Alpha Metals")
    expect(res.body.data.batches[0].failedJobs).toBe(1)
    expect(res.body.data.batches[0].failureRate).toBe(50)
  })
})
