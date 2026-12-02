const bcrypt = require("bcryptjs")
const config = require("../config/env")
const {
  sequelize,
  User,
  Supplier,
  Plant,
  DieType,
  ProcessStage,
  FailReason,
  MaterialBatch,
  Job,
  JobStageLog,
} = require("../models")

const SUPPLIERS = [
  { name: "Meridian Metals", contact: "orders@meridian.example", notes: "Primary tool steel supplier" },
  { name: "Kotagala Alloys", contact: "sales@kotagala.example", notes: "Local alloy supplier" },
  { name: "Nordsteel GmbH", contact: "export@nordsteel.example", notes: "Imported D2 stock" },
]

const PLANTS = [
  { name: "Colombo Plant", location: "Colombo" },
  { name: "Kandy Plant", location: "Kandy" },
]

const DIE_TYPES = [
  "Extrusion Die 120",
  "Forging Die 45",
  "Punch Die 22",
  "Bending Die 8",
]

const STAGES = [
  "Material Inspection",
  "Cutting",
  "Machining",
  "Heat Treatment",
  "Final Inspection",
]

const REASONS = [
  "Crack",
  "Dimension Error",
  "Surface Defect",
  "Hardness Out of Range",
  "Material Contamination",
]

const BATCHES = [
  { batchNo: "M-2401", supplier: 0, materialType: "H13 Tool Steel", quantity: 1200, unit: "kg" },
  { batchNo: "M-2402", supplier: 0, materialType: "H13 Tool Steel", quantity: 950, unit: "kg" },
  { batchNo: "K-1180", supplier: 1, materialType: "D2 Steel", quantity: 800, unit: "kg" },
  { batchNo: "K-1181", supplier: 1, materialType: "O1 Steel", quantity: 640, unit: "kg" },
  { batchNo: "N-7700", supplier: 2, materialType: "D2 Steel", quantity: 1500, unit: "kg" },
  { batchNo: "N-7701", supplier: 2, materialType: "M2 Steel", quantity: 1100, unit: "kg" },
]

// passStages: how many stages the job clears; failAt: stage index that fails.
const JOBS = [
  { jobNo: "DEMO-1001", batch: 0, dieType: 0, plant: 0, passStages: 5 },
  { jobNo: "DEMO-1002", batch: 0, dieType: 0, plant: 0, failAt: 2, reason: 0 },
  { jobNo: "DEMO-1003", batch: 1, dieType: 1, plant: 0, passStages: 5 },
  { jobNo: "DEMO-1004", batch: 1, dieType: 1, plant: 1, failAt: 3, reason: 1 },
  { jobNo: "DEMO-1005", batch: 2, dieType: 2, plant: 0, passStages: 5 },
  { jobNo: "DEMO-1006", batch: 2, dieType: 2, plant: 0, passStages: 2 },
  { jobNo: "DEMO-1007", batch: 3, dieType: 2, plant: 1, failAt: 1, reason: 2 },
  { jobNo: "DEMO-1008", batch: 3, dieType: 3, plant: 1, passStages: 5 },
  { jobNo: "DEMO-1009", batch: 4, dieType: 3, plant: 0, passStages: 5 },
  { jobNo: "DEMO-1010", batch: 4, dieType: 0, plant: 0, failAt: 4, reason: 3 },
  { jobNo: "DEMO-1011", batch: 5, dieType: 1, plant: 1, passStages: 3 },
  { jobNo: "DEMO-1012", batch: 5, dieType: 2, plant: 1, passStages: 5 },
]

async function seedReference(transaction, passwordHash, managerHash) {
  const [admin] = await User.findOrCreate({
    where: { email: "admin@dtqs.local" },
    defaults: { name: "System Admin", passwordHash, role: "admin", isActive: true },
    transaction,
  })

  const [manager] = await User.findOrCreate({
    where: { email: "manager@dtqs.local" },
    defaults: { name: "Shop Floor Manager", passwordHash: managerHash, role: "manager", isActive: true },
    transaction,
  })

  const suppliers = []
  for (const item of SUPPLIERS) {
    const [supplier] = await Supplier.findOrCreate({
      where: { name: item.name },
      defaults: item,
      transaction,
    })
    suppliers.push(supplier)
  }

  const plants = []
  for (const item of PLANTS) {
    const [plant] = await Plant.findOrCreate({
      where: { name: item.name },
      defaults: item,
      transaction,
    })
    plants.push(plant)
  }

  const dieTypes = []
  for (const name of DIE_TYPES) {
    const [dieType] = await DieType.findOrCreate({ where: { name }, defaults: { name }, transaction })
    dieTypes.push(dieType)
  }

  const stages = []
  for (let index = 0; index < STAGES.length; index += 1) {
    const [stage] = await ProcessStage.findOrCreate({
      where: { orderNo: index + 1 },
      defaults: { name: STAGES[index], orderNo: index + 1, isActive: true },
      transaction,
    })
    stages.push(stage)
  }

  const reasons = []
  for (const name of REASONS) {
    const [reason] = await FailReason.findOrCreate({
      where: { name },
      defaults: { name, isActive: true },
      transaction,
    })
    reasons.push(reason)
  }

  const batches = []
  for (const item of BATCHES) {
    const [batch] = await MaterialBatch.findOrCreate({
      where: { supplierId: suppliers[item.supplier].id, batchNo: item.batchNo },
      defaults: {
        supplierId: suppliers[item.supplier].id,
        plantId: plants[item.supplier % plants.length].id,
        batchNo: item.batchNo,
        materialType: item.materialType,
        receivedDate: "2026-08-15",
        quantity: item.quantity,
        unit: item.unit,
        status: "active",
      },
      transaction,
    })
    batches.push(batch)
  }

  return { admin, manager, suppliers, plants, dieTypes, stages, reasons, batches }
}

async function seedJobs(transaction, context) {
  const { manager, dieTypes, plants, stages, reasons, batches } = context
  const base = new Date("2026-09-01T08:00:00Z").getTime()
  const hour = 60 * 60 * 1000

  for (let index = 0; index < JOBS.length; index += 1) {
    const plan = JOBS[index]
    const exists = await Job.findOne({ where: { jobNo: plan.jobNo }, transaction })
    if (exists) continue

    const start = new Date(base + index * 24 * hour)
    let cursor = start
    let status = "in_progress"
    let currentStageId = stages[0].id
    let finishedAt = null

    const job = await Job.create(
      {
        jobNo: plan.jobNo,
        dieTypeId: dieTypes[plan.dieType].id,
        plantId: plants[plan.plant].id,
        materialBatchId: batches[plan.batch].id,
        currentStageId: stages[0].id,
        currentStageStartedAt: start,
        status: "in_progress",
        notes: "Seeded demo job",
        createdBy: manager.id,
        createdAt: start,
        updatedAt: start,
      },
      { transaction }
    )

    const steps = plan.failAt !== undefined ? plan.failAt + 1 : plan.passStages
    for (let step = 0; step < steps; step += 1) {
      const stage = stages[step]
      const startedAt = cursor
      const completedAt = new Date(startedAt.getTime() + 4 * hour)
      const failed = plan.failAt === step

      await JobStageLog.create(
        {
          jobId: job.id,
          stageId: stage.id,
          performedBy: manager.id,
          failReasonId: failed ? reasons[plan.reason].id : null,
          result: failed ? "fail" : "pass",
          failNote: failed ? "Recorded during demo seeding" : null,
          attemptNo: 1,
          startedAt,
          completedAt,
          createdAt: startedAt,
          updatedAt: completedAt,
        },
        { transaction }
      )

      cursor = completedAt

      if (failed) {
        status = "failed"
        finishedAt = completedAt
        currentStageId = stage.id
      } else if (step === stages.length - 1) {
        status = "completed"
        finishedAt = completedAt
        currentStageId = stage.id
      } else {
        currentStageId = stages[step + 1].id
      }
    }

    await job.update(
      {
        status,
        finishedAt,
        currentStageId,
        currentStageStartedAt: status === "in_progress" ? cursor : null,
      },
      { transaction }
    )
  }
}

module.exports = {
  async up() {
    return sequelize.transaction(async (transaction) => {
      const passwordHash = await bcrypt.hash("Admin@12345", config.bcryptRounds)
      const managerHash = await bcrypt.hash("Manager@12345", config.bcryptRounds)

      const context = await seedReference(transaction, passwordHash, managerHash)
      await seedJobs(transaction, context)
    })
  },

  async down() {
    return sequelize.transaction(async (transaction) => {
      await JobStageLog.destroy({ where: {}, transaction })
      await Job.destroy({ where: {}, transaction })
      await MaterialBatch.destroy({ where: {}, transaction })
      await FailReason.destroy({ where: {}, transaction })
      await ProcessStage.destroy({ where: {}, transaction })
      await DieType.destroy({ where: {}, transaction })
      await Plant.destroy({ where: {}, transaction })
      await Supplier.destroy({ where: {}, transaction })
      await User.destroy({ where: {}, transaction })
    })
  },
}
