require("../helpers/env")

const request = require("supertest")
const { createApp } = require("../../src/app")
const db = require("../helpers/db")

const app = createApp()

/** Wipes the test database and seeds the standard fixtures. */
async function reset() {
  await db.resetDb()
  return db.seedBase()
}

afterAll(async () => {
  await db.closeDb()
})

function bearer(token) {
  return { Authorization: `Bearer ${token}` }
}

/** Creates a standalone job through the real endpoint. */
async function createJob(base, overrides = {}) {
  const payload = {
    jobNo: `JOB-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    dieTypeId: base.solidDieType.id,
    plateTypeId: base.solidPlate.id,
    plantId: base.plantA.id,
    materialBatchId: base.materialA.id,
    ...overrides,
  }
  const res = await request(app)
    .post("/api/jobs")
    .set(bearer(base.adminToken))
    .send(payload)
  if (res.status !== 201) {
    throw new Error(`createJob failed: ${res.status} ${JSON.stringify(res.body)}`)
  }
  return res.body.data
}

/** Creates a section (and its dies) through the real endpoint. */
async function createSection(base, overrides = {}) {
  const payload = {
    referenceNo: `REF-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    sectionNo: "S-01",
    dieTypeId: base.solidDieType.id,
    plateTypeId: base.solidPlate.id,
    plantId: base.plantA.id,
    materialBatchId: base.materialA.id,
    dieCount: 2,
    rackNo: "R-100",
    ...overrides,
  }
  const res = await request(app)
    .post("/api/sections")
    .set(bearer(base.adminToken))
    .send(payload)
  if (res.status !== 201) {
    throw new Error(`createSection failed: ${res.status} ${JSON.stringify(res.body)}`)
  }
  return res.body.data
}

module.exports = {
  request,
  app,
  db,
  reset,
  bearer,
  createJob,
  createSection,
}
