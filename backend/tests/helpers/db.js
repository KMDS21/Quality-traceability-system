require("./env")

const { Client } = require("pg")
const bcrypt = require("bcryptjs")
const testEnv = require("./env")
const {
  sequelize,
  User,
  Supplier,
  Plant,
  MaterialBatch,
  DieType,
  PlateType,
  Workstation,
  ProcessStage,
  FailReason,
  ProcessTemplate,
  ProcessTemplateStage,
  Reference,
  Section,
  Job,
  JobStage,
  JobStageLog,
  ImportedDie,
  AuditLog,
} = require("../../src/models")
const authService = require("../../src/services/authService")

const TABLES = [
  "job_stage_logs",
  "job_stages",
  "jobs",
  "sections",
  "references",
  "process_template_stages",
  "process_templates",
  "imported_dies",
  "audit_logs",
  "material_batches",
  "plate_types",
  "die_types",
  "process_stages",
  "workstations",
  "fail_reasons",
  "plants",
  "suppliers",
  "users",
]

async function ensureDatabase() {
  if (testEnv.usingDedicatedDatabase) return

  const target = new URL(testEnv.targetDatabaseUrl)
  const name = decodeURIComponent(target.pathname.replace(/^\//, ""))
  const ssl = /neon\.tech|sslmode=require|supabase\.co/i.test(testEnv.baseDatabaseUrl)
    ? { rejectUnauthorized: false }
    : undefined

  const client = new Client({ connectionString: testEnv.baseDatabaseUrl, ssl })
  await client.connect()
  try {
    const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      name,
    ])
    if (existing.rowCount === 0) {
      const quoted = `"${name.replace(/"/g, '""')}"`
      await client.query(`CREATE DATABASE ${quoted}`)
    }
  } finally {
    await client.end()
  }
}

async function initDb() {
  await ensureDatabase()
  await sequelize.sync({ force: true })
}

async function resetDb() {
  await sequelize.query(
    `TRUNCATE TABLE ${TABLES.map((table) => `"${table}"`).join(", ")} RESTART IDENTITY CASCADE`
  )
}

async function closeDb() {
  await sequelize.close()
}

const PASSWORD = "secret123"
const hash = bcrypt.hashSync(PASSWORD, 4)

async function seedBase() {
  const [admin, manager] = await User.bulkCreate(
    [
      { name: "Test Admin", email: "admin@dtqs.test", passwordHash: hash, role: "admin" },
      { name: "Test Manager", email: "manager@dtqs.test", passwordHash: hash, role: "manager" },
    ],
    { returning: true }
  )

  const [supplierA, supplierB] = await Supplier.bulkCreate(
    [{ name: "Alpha Metals" }, { name: "Beta Alloys" }],
    { returning: true }
  )

  const [plantA, plantB] = await Plant.bulkCreate(
    [{ name: "Plant North" }, { name: "Plant South" }],
    { returning: true }
  )

  const [materialA, materialB] = await MaterialBatch.bulkCreate(
    [
      { supplierId: supplierA.id, materialType: "H13 Steel" },
      { supplierId: supplierB.id, materialType: "DC53 Steel" },
    ],
    { returning: true }
  )

  const [solidDieType, hollowDieType] = await DieType.bulkCreate(
    [{ name: "Solid" }, { name: "Hollow" }],
    { returning: true }
  )

  const [solidPlate, feeder, backerSolid, hollowPlate, mandrel, backerHollow] =
    await PlateType.bulkCreate(
      [
        { dieTypeId: solidDieType.id, name: "Solid Die", sortOrder: 1 },
        { dieTypeId: solidDieType.id, name: "Feeder", sortOrder: 2 },
        { dieTypeId: solidDieType.id, name: "Backer", sortOrder: 3 },
        { dieTypeId: hollowDieType.id, name: "Hollow Die", sortOrder: 1 },
        {
          dieTypeId: hollowDieType.id,
          name: "Mandrel",
          hasComplexity: true,
          sortOrder: 2,
        },
        { dieTypeId: hollowDieType.id, name: "Backer", sortOrder: 3 },
      ],
      { returning: true }
    )

  const [lathe, cnc] = await Workstation.bulkCreate(
    [{ name: "Lathe 1" }, { name: "CNC 1" }],
    { returning: true }
  )

  const stages = await ProcessStage.bulkCreate(
    [
      { name: "Roughing", orderNo: 1, workstationId: lathe.id },
      { name: "Machining", orderNo: 2, workstationId: cnc.id },
      { name: "Polishing", orderNo: 3, workstationId: cnc.id },
    ],
    { returning: true }
  )

  const [failReason] = await FailReason.bulkCreate([{ name: "Out of tolerance" }], {
    returning: true,
  })

  const template = await ProcessTemplate.create({
    plateTypeId: solidPlate.id,
    complexity: "none",
    isActive: true,
  })
  await ProcessTemplateStage.bulkCreate(
    stages.map((stage, index) => ({
      templateId: template.id,
      stageId: stage.id,
      orderNo: index + 1,
      plannedHours: index + 1,
    }))
  )

  const mandrelTemplate = await ProcessTemplate.create({
    plateTypeId: mandrel.id,
    complexity: "simple",
    isActive: true,
  })
  await ProcessTemplateStage.bulkCreate(
    stages.map((stage, index) => ({
      templateId: mandrelTemplate.id,
      stageId: stage.id,
      orderNo: index + 1,
      plannedHours: index + 1,
    }))
  )

  return {
    password: PASSWORD,
    admin,
    manager,
    adminToken: authService.signToken(admin),
    managerToken: authService.signToken(manager),
    supplierA,
    supplierB,
    plantA,
    plantB,
    materialA,
    materialB,
    solidDieType,
    hollowDieType,
    solidPlate,
    feeder,
    backerSolid,
    hollowPlate,
    mandrel,
    backerHollow,
    lathe,
    cnc,
    stages,
    failReason,
    template,
    mandrelTemplate,
  }
}

function auth(token) {
  return { Authorization: `Bearer ${token}` }
}

module.exports = {
  initDb,
  resetDb,
  closeDb,
  seedBase,
  auth,
  sequelize,
  models: {
    User,
    Supplier,
    Plant,
    MaterialBatch,
    DieType,
    PlateType,
    Workstation,
    ProcessStage,
    FailReason,
    ProcessTemplate,
    ProcessTemplateStage,
    Reference,
    Section,
    Job,
    JobStage,
    JobStageLog,
    ImportedDie,
    AuditLog,
  },
}
