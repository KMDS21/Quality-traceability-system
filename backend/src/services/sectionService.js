const { Op } = require("sequelize")
const sequelize = require("../config/database")
const {
  Section,
  Reference,
  Job,
  DieType,
  PlateType,
  Plant,
  MaterialBatch,
  Supplier,
  ProcessTemplate,
  ProcessStage,
} = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const jobService = require("./jobService")
const { purgeJobs } = require("./jobPurgeService")

const sectionIncludes = [
  { model: Reference, as: "reference", attributes: ["id", "referenceNo"] },
  { model: DieType, as: "dieType", attributes: ["id", "name"] },
  { model: PlateType, as: "plateType", attributes: ["id", "name", "hasComplexity"] },
  { model: Plant, as: "plant", attributes: ["id", "name", "location"] },
  {
    model: MaterialBatch,
    as: "batch",
    attributes: ["id", "materialType", "status"],
    include: [{ model: Supplier, as: "supplier", attributes: ["id", "name"] }],
  },
  { model: ProcessTemplate, as: "template", attributes: ["id", "complexity"] },
]

const dieInclude = {
  model: Job,
  as: "dies",
  attributes: [
    "id",
    "sectionId",
    "jobNo",
    "dieNo",
    "status",
    "currentStageId",
    "currentStageStartedAt",
    "finishedAt",
    "createdAt",
  ],
  include: [{ model: ProcessStage, as: "currentStage", attributes: ["id", "name", "orderNo"] }],
}

function buildJobNo(referenceNo, sectionNo, dieNo) {
  return `${referenceNo}-${sectionNo}-D${dieNo}`
}

function assertJobNoFits(jobNo) {
  if (jobNo.length > 80) {
    throw ApiError.unprocessable(
      "Reference and section numbers are too long together. Keep the generated die code under 80 characters."
    )
  }
}

function decorate(section, diesInput) {
  const plain = section.toJSON ? section.toJSON() : section
  const dies = [...(diesInput ?? plain.dies ?? [])].sort(
    (a, b) => (a.dieNo ?? 0) - (b.dieNo ?? 0)
  )
  return {
    ...plain,
    dies,
    progress: {
      total: dies.length,
      completed: dies.filter((die) => die.status === "completed").length,
      failed: dies.filter((die) => die.status === "failed").length,
      inProgress: dies.filter((die) => die.status === "in_progress").length,
    },
  }
}

async function list({ search, referenceId } = {}, { limit, offset }) {
  const where = {}
  if (referenceId) where.referenceId = referenceId
  if (search) {
    const term = `%${search}%`
    where[Op.or] = [
      { sectionNo: { [Op.iLike]: term } },
      { rackNo: { [Op.iLike]: term } },
      { "$reference.reference_no$": { [Op.iLike]: term } },
    ]
  }

  // Fetch the page of sections first, then their dies. A hasMany join would
  // make LIMIT count die rows instead of sections.
  const { rows, count } = await Section.findAndCountAll({
    where,
    include: sectionIncludes,
    limit,
    offset,
    distinct: true,
    subQuery: false,
    order: [
      [{ model: Reference, as: "reference" }, "referenceNo", "ASC"],
      ["sectionNo", "ASC"],
      ["id", "ASC"],
    ],
  })

  const ids = rows.map((section) => section.id)
  const dies = ids.length
    ? await Job.findAll({
        where: { sectionId: ids },
        attributes: dieInclude.attributes,
        include: dieInclude.include,
        order: [["dieNo", "ASC"]],
      })
    : []

  const bySection = new Map()
  dies.forEach((die) => {
    const key = Number(die.sectionId)
    if (!bySection.has(key)) bySection.set(key, [])
    bySection.get(key).push(die)
  })

  return {
    sections: rows.map((section) => decorate(section, bySection.get(section.id) ?? [])),
    total: count,
  }
}

async function findById(id, options = {}) {
  const section = await Section.findByPk(id, {
    include: [...sectionIncludes, dieInclude],
    transaction: options.transaction,
  })
  return section ? decorate(section) : null
}

async function get(id) {
  const section = await findById(id)
  if (!section) throw ApiError.notFound("Section not found")
  return section
}

/**
 * Everything the section PDF needs: the section with its shared setup, plus
 * every die job with its full stage sequence and history.
 */
async function report(id) {
  const section = await get(id)
  const jobs = await Promise.all(
    section.dies.map((die) => jobService.findById(die.id, { withLogs: true }))
  )
  return { section, jobs: jobs.filter(Boolean) }
}

async function findOrCreateReference(payload, actor, transaction) {
  if (payload.referenceId) {
    const reference = await Reference.findByPk(payload.referenceId, { transaction })
    if (!reference) throw ApiError.unprocessable("Reference does not exist")
    return reference
  }

  const referenceNo = payload.referenceNo.trim()
  let reference = await Reference.findOne({
    where: { referenceNo: { [Op.iLike]: referenceNo } },
    transaction,
  })
  if (reference) return reference

  reference = await Reference.create(
    { referenceNo, notes: null, createdBy: actor.id },
    { transaction }
  )
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "reference",
    entityId: reference.id,
    newValue: { referenceNo: reference.referenceNo },
    transaction,
  })
  return reference
}

async function create(payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const reference = await findOrCreateReference(payload, actor, transaction)
    const sectionNo = payload.sectionNo.trim()

    const duplicate = await Section.findOne({
      where: {
        referenceId: reference.id,
        sectionNo: { [Op.iLike]: sectionNo },
      },
      transaction,
    })
    if (duplicate) {
      throw ApiError.conflict(
        `Section ${sectionNo} already exists under ${reference.referenceNo}`
      )
    }

    const setup = await jobService.resolveSetup(payload, transaction)
    assertJobNoFits(buildJobNo(reference.referenceNo, sectionNo, 1))

    const section = await Section.create(
      {
        referenceId: reference.id,
        sectionNo,
        dieTypeId: setup.dieType.id,
        plateTypeId: setup.plateType.id,
        complexity: setup.complexity,
        plantId: setup.plant.id,
        materialBatchId: setup.batch.id,
        templateId: setup.template.id,
        rackNo: payload.rackNo?.trim() || null,
        notes: payload.notes || null,
        createdBy: actor.id,
      },
      { transaction }
    )

    const dieCount = Number(payload.dieCount) || 1
    for (let dieNo = 1; dieNo <= dieCount; dieNo += 1) {
      await jobService.insertJob(
        setup,
        {
          jobNo: buildJobNo(reference.referenceNo, sectionNo, dieNo),
          sectionId: section.id,
          dieNo,
          notes: payload.notes,
        },
        actor,
        transaction
      )
    }

    await auditService.record({
      userId: actor.id,
      action: "create",
      entity: "section",
      entityId: section.id,
      newValue: {
        referenceNo: reference.referenceNo,
        sectionNo,
        rackNo: section.rackNo,
        dieTypeId: section.dieTypeId,
        plateTypeId: section.plateTypeId,
        complexity: section.complexity,
        plantId: section.plantId,
        materialBatchId: section.materialBatchId,
        templateId: section.templateId,
        dieCount,
      },
      transaction,
    })

    return findById(section.id, { transaction })
  })
}

async function addDies(sectionId, payload, actor) {
  return sequelize.transaction(async (transaction) => {
    const section = await Section.findByPk(sectionId, {
      transaction,
      lock: { level: transaction.LOCK.UPDATE },
    })
    if (!section) throw ApiError.notFound("Section not found")

    const reference = await Reference.findByPk(section.referenceId, { transaction })
    if (!reference) throw ApiError.unprocessable("Reference does not exist")

    const setup = await jobService.resolveSetup(
      {
        materialBatchId: section.materialBatchId,
        dieTypeId: section.dieTypeId,
        plateTypeId: section.plateTypeId,
        complexity: section.complexity,
        plantId: section.plantId,
      },
      transaction
    )

    const highest = await Job.max("dieNo", { where: { sectionId }, transaction })
    const start = (Number(highest) || 0) + 1
    const amount = Number(payload.count) || 1

    for (let offset = 0; offset < amount; offset += 1) {
      const dieNo = start + offset
      const jobNo = buildJobNo(reference.referenceNo, section.sectionNo, dieNo)
      assertJobNoFits(jobNo)
      await jobService.insertJob(setup, { jobNo, sectionId, dieNo }, actor, transaction)
    }

    if (Number(section.templateId) !== Number(setup.template.id)) {
      await section.update({ templateId: setup.template.id }, { transaction })
    }

    await auditService.record({
      userId: actor.id,
      action: "add_dies",
      entity: "section",
      entityId: section.id,
      newValue: {
        referenceNo: reference.referenceNo,
        sectionNo: section.sectionNo,
        added: amount,
        firstDieNo: start,
      },
      transaction,
    })

    return findById(section.id, { transaction })
  })
}

async function update(id, payload, actor) {
  const section = await Section.findByPk(id)
  if (!section) throw ApiError.notFound("Section not found")

  const before = section.toJSON()
  const changes = {}
  if (payload.rackNo !== undefined) changes.rackNo = payload.rackNo?.trim() || null
  if (payload.notes !== undefined) changes.notes = payload.notes

  if (Object.keys(changes).length === 0) return get(id)

  await section.update(changes)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "section",
    entityId: section.id,
    oldValue: { rackNo: before.rackNo, notes: before.notes },
    newValue: { rackNo: section.rackNo, notes: section.notes },
  })
  return get(id)
}

async function remove(id, actor) {
  return sequelize.transaction(async (transaction) => {
    const section = await Section.findByPk(id, { transaction })
    if (!section) throw ApiError.notFound("Section not found")

    const jobs = await Job.findAll({
      where: { sectionId: id },
      attributes: ["id"],
      transaction,
    })
    await purgeJobs(jobs.map((job) => job.id), transaction)
    await section.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "section",
      entityId: Number(id),
      oldValue: section,
      newValue: { deletedJobs: jobs.length },
      transaction,
    })

    return { id: Number(id), deletedJobs: jobs.length }
  })
}

module.exports = { list, get, findById, report, create, addDies, update, remove }
