const { request, app, db, reset, bearer } = require("./helpers")
const { Job, Section } = db.models

describe("reference and section APIs", () => {
  let base

  beforeEach(async () => {
    base = await reset()
  })

  describe("references", () => {
    test("creates a reference and lists it with its section count", async () => {
      const created = await request(app)
        .post("/api/references")
        .set(bearer(base.managerToken))
        .send({ referenceNo: "REF-100", notes: "First" })
        .expect(201)
      expect(created.body.data.referenceNo).toBe("REF-100")

      const list = await request(app)
        .get("/api/references")
        .set(bearer(base.managerToken))
        .expect(200)
      expect(list.body.data).toContainEqual(
        expect.objectContaining({ referenceNo: "REF-100", sectionCount: 0 })
      )
    })

    test("rejects a duplicate reference number case-insensitively", async () => {
      await request(app)
        .post("/api/references")
        .set(bearer(base.managerToken))
        .send({ referenceNo: "REF-100" })
        .expect(201)
      await request(app)
        .post("/api/references")
        .set(bearer(base.managerToken))
        .send({ referenceNo: "ref-100" })
        .expect(409)
    })

    test("updates notes but refuses a rename once it has sections", async () => {
      const created = await request(app)
        .post("/api/references")
        .set(bearer(base.managerToken))
        .send({ referenceNo: "REF-200" })
        .expect(201)

      const notes = await request(app)
        .patch(`/api/references/${created.body.data.id}`)
        .set(bearer(base.managerToken))
        .send({ notes: "Updated" })
        .expect(200)
      expect(notes.body.data.notes).toBe("Updated")

      await request(app)
        .post("/api/sections")
        .set(bearer(base.managerToken))
        .send({
          referenceId: created.body.data.id,
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          dieCount: 1,
        })
        .expect(201)

      const rename = await request(app)
        .patch(`/api/references/${created.body.data.id}`)
        .set(bearer(base.managerToken))
        .send({ referenceNo: "REF-201" })
        .expect(409)
      expect(rename.body.error.message).toMatch(/number cannot be changed/)
    })

    test("deleting a reference removes its sections and dies", async () => {
      const section = await request(app)
        .post("/api/sections")
        .set(bearer(base.managerToken))
        .send({
          referenceNo: "REF-300",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          dieCount: 2,
        })
        .expect(201)

      const res = await request(app)
        .delete(`/api/references/${section.body.data.referenceId}`)
        .set(bearer(base.adminToken))
        .expect(200)
      expect(res.body.data.deletedSections).toBe(1)
      expect(res.body.data.deletedJobs).toBe(2)
      expect(await Section.findByPk(section.body.data.id)).toBeNull()
      expect(await Job.count()).toBe(0)
    })

    test("404s for an unknown reference", async () => {
      await request(app)
        .delete("/api/references/99999")
        .set(bearer(base.adminToken))
        .expect(404)
    })
  })

  describe("sections", () => {
    test("creating a section generates one numbered die per count", async () => {
      const res = await request(app)
        .post("/api/sections")
        .set(bearer(base.adminToken))
        .send({
          referenceNo: "REF-400",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          dieCount: 2,
          rackNo: " R-001 ",
        })
        .expect(201)

      expect(res.body.data.rackNo).toBe("R-001")
      expect(res.body.data.progress).toEqual({
        total: 2,
        completed: 0,
        failed: 0,
        inProgress: 2,
      })
      expect(res.body.data.dies.map((die) => die.jobNo)).toEqual([
        "REF-400-S-01-D1",
        "REF-400-S-01-D2",
      ])
    })

    test("refuses a duplicate section number under the same reference", async () => {
      const payload = {
        referenceNo: "REF-401",
        sectionNo: "S-01",
        dieTypeId: base.solidDieType.id,
        plateTypeId: base.solidPlate.id,
        plantId: base.plantA.id,
        materialBatchId: base.materialA.id,
      }
      await request(app)
        .post("/api/sections")
        .set(bearer(base.adminToken))
        .send(payload)
        .expect(201)
      const res = await request(app)
        .post("/api/sections")
        .set(bearer(base.adminToken))
        .send(payload)
        .expect(409)
      expect(res.body.error.message).toMatch(/already exists/)
    })

    test("requires a reference", async () => {
      const res = await request(app)
        .post("/api/sections")
        .set(bearer(base.adminToken))
        .send({
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
        })
        .expect(422)
      expect(res.body.error.details.map((item) => item.message).join(" ")).toMatch(
        /reference/i
      )
    })

    test("refuses a plate type from another die type", async () => {
      const res = await request(app)
        .post("/api/sections")
        .set(bearer(base.adminToken))
        .send({
          referenceNo: "REF-402",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.mandrel.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
        })
        .expect(422)
      expect(res.body.error.message).toMatch(/does not belong/)
    })

    test("refuses a plate type with no configured template", async () => {
      const res = await request(app)
        .post("/api/sections")
        .set(bearer(base.adminToken))
        .send({
          referenceNo: "REF-403",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.feeder.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
        })
        .expect(422)
      expect(res.body.error.message).toMatch(/No process template/)
    })

    test("adds dies after creation and keeps numbering", async () => {
      const created = await request(app)
        .post("/api/sections")
        .set(bearer(base.managerToken))
        .send({
          referenceNo: "REF-404",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          dieCount: 2,
        })
        .expect(201)

      const res = await request(app)
        .post(`/api/sections/${created.body.data.id}/dies`)
        .set(bearer(base.managerToken))
        .send({ count: 2 })
        .expect(201)
      expect(res.body.data.dies.map((die) => die.jobNo)).toEqual([
        "REF-404-S-01-D1",
        "REF-404-S-01-D2",
        "REF-404-S-01-D3",
        "REF-404-S-01-D4",
      ])
    })

    test("lists, filters and reads sections", async () => {
      const created = await request(app)
        .post("/api/sections")
        .set(bearer(base.managerToken))
        .send({
          referenceNo: "REF-405",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          rackNo: "R-405",
        })
        .expect(201)

      const list = await request(app)
        .get("/api/sections?search=R-405")
        .set(bearer(base.managerToken))
        .expect(200)
      expect(list.body.data).toHaveLength(1)
      expect(list.body.meta.total).toBe(1)

      const single = await request(app)
        .get(`/api/sections/${created.body.data.id}`)
        .set(bearer(base.managerToken))
        .expect(200)
      expect(single.body.data.dies).toHaveLength(1)
    })

    test("updates the rack and records an audit entry", async () => {
      const created = await request(app)
        .post("/api/sections")
        .set(bearer(base.managerToken))
        .send({
          referenceNo: "REF-406",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          rackNo: "R-OLD",
        })
        .expect(201)

      const res = await request(app)
        .patch(`/api/sections/${created.body.data.id}`)
        .set(bearer(base.managerToken))
        .send({ rackNo: "R-NEW" })
        .expect(200)
      expect(res.body.data.rackNo).toBe("R-NEW")

      const logs = await request(app)
        .get(`/api/audit-logs?entity=section&entityId=${created.body.data.id}`)
        .set(bearer(base.adminToken))
        .expect(200)
      const entries = logs.body.data.map((row) => ({
        action: row.action,
        oldValue: row.oldValue,
        newValue: row.newValue,
      }))
      expect(entries).toContainEqual(
        expect.objectContaining({
          action: "update",
          oldValue: expect.objectContaining({ rackNo: "R-OLD" }),
          newValue: expect.objectContaining({ rackNo: "R-NEW" }),
        })
      )
    })

    test("section report includes every die with its stages and logs", async () => {
      const created = await request(app)
        .post("/api/sections")
        .set(bearer(base.managerToken))
        .send({
          referenceNo: "REF-407",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          dieCount: 2,
        })
        .expect(201)

      const res = await request(app)
        .get(`/api/sections/${created.body.data.id}/report`)
        .set(bearer(base.managerToken))
        .expect(200)
      expect(res.body.data.section.id).toBe(created.body.data.id)
      expect(res.body.data.jobs).toHaveLength(2)
      expect(res.body.data.jobs[0].stageSequence).toHaveLength(3)
      expect(res.body.data.jobs[0].logs).toEqual([])
    })

    test("deleting a section deletes its dies", async () => {
      const created = await request(app)
        .post("/api/sections")
        .set(bearer(base.managerToken))
        .send({
          referenceNo: "REF-408",
          sectionNo: "S-01",
          dieTypeId: base.solidDieType.id,
          plateTypeId: base.solidPlate.id,
          plantId: base.plantA.id,
          materialBatchId: base.materialA.id,
          dieCount: 3,
        })
        .expect(201)

      const res = await request(app)
        .delete(`/api/sections/${created.body.data.id}`)
        .set(bearer(base.managerToken))
        .expect(200)
      expect(res.body.data.deletedJobs).toBe(3)
      expect(await Job.count()).toBe(0)
    })

    test("404s for an unknown section report", async () => {
      await request(app)
        .get("/api/sections/99999/report")
        .set(bearer(base.managerToken))
        .expect(404)
    })
  })
})
