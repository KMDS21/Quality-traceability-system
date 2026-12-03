const { Op } = require("sequelize")
const sequelize = require("../config/database")
const { Reference, Section, Job } = require("../models")
const ApiError = require("../utils/ApiError")
const auditService = require("./auditService")
const { purgeJobs } = require("./jobPurgeService")

async function list() {
  const rows = await Reference.findAll({
    include: [{ model: Section, as: "sections", attributes: ["id"] }],
    order: [["referenceNo", "ASC"]],
  })
  return rows.map((row) => {
    const plain = row.toJSON()
    const sections = plain.sections ?? []
    delete plain.sections
    return { ...plain, sectionCount: sections.length }
  })
}

async function get(id) {
  const reference = await Reference.findByPk(id)
  if (!reference) throw ApiError.notFound("Reference not found")
  return reference
}

async function assertUnique(referenceNo, excludeId) {
  const existing = await Reference.findOne({
    where: {
      referenceNo: { [Op.iLike]: referenceNo },
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
  })
  if (existing) throw ApiError.conflict(`Reference ${referenceNo} already exists`)
}

async function create(payload, actor) {
  const referenceNo = payload.referenceNo.trim()
  await assertUnique(referenceNo)
  const reference = await Reference.create({
    referenceNo,
    notes: payload.notes || null,
    createdBy: actor.id,
  })
  await auditService.record({
    userId: actor.id,
    action: "create",
    entity: "reference",
    entityId: reference.id,
    newValue: { referenceNo: reference.referenceNo, notes: reference.notes },
  })
  return reference
}

async function update(id, payload, actor) {
  const reference = await get(id)
  const before = reference.toJSON()
  const changes = {}

  if (payload.referenceNo !== undefined) {
    const next = payload.referenceNo.trim()
    if (next.toLowerCase() !== reference.referenceNo.toLowerCase()) {
      const sections = await Section.count({ where: { referenceId: id } })
      if (sections > 0) {
        throw ApiError.conflict(
          "This reference already has sections. Its number cannot be changed."
        )
      }
      await assertUnique(next, id)
      changes.referenceNo = next
    }
  }
  if (payload.notes !== undefined) changes.notes = payload.notes

  if (Object.keys(changes).length === 0) return reference
  await reference.update(changes)
  await auditService.record({
    userId: actor.id,
    action: "update",
    entity: "reference",
    entityId: reference.id,
    oldValue: { referenceNo: before.referenceNo, notes: before.notes },
    newValue: { referenceNo: reference.referenceNo, notes: reference.notes },
  })
  return reference
}

async function remove(id, actor) {
  return sequelize.transaction(async (transaction) => {
    const reference = await Reference.findByPk(id, { transaction })
    if (!reference) throw ApiError.notFound("Reference not found")

    const sections = await Section.findAll({
      where: { referenceId: id },
      attributes: ["id"],
      transaction,
    })
    const sectionIds = sections.map((section) => section.id)
    const jobs = sectionIds.length
      ? await Job.findAll({
          where: { sectionId: sectionIds },
          attributes: ["id"],
          transaction,
        })
      : []

    await purgeJobs(jobs.map((job) => job.id), transaction)
    await Section.destroy({ where: { referenceId: id }, transaction })
    await reference.destroy({ transaction })

    await auditService.record({
      userId: actor.id,
      action: "delete",
      entity: "reference",
      entityId: Number(id),
      oldValue: reference,
      newValue: { deletedSections: sectionIds.length, deletedJobs: jobs.length },
      transaction,
    })

    return { id: Number(id), deletedSections: sectionIds.length, deletedJobs: jobs.length }
  })
}

module.exports = { list, get, create, update, remove }
