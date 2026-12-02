const sequelize = require("../config/database")

const User = require("./user")(sequelize)
const Supplier = require("./supplier")(sequelize)
const Plant = require("./plant")(sequelize)
const MaterialBatch = require("./materialBatch")(sequelize)
const DieType = require("./dieType")(sequelize)
const Workstation = require("./workstation")(sequelize)
const ProcessStage = require("./processStage")(sequelize)
const FailReason = require("./failReason")(sequelize)
const Job = require("./job")(sequelize)
const JobStageLog = require("./jobStageLog")(sequelize)
const JobStage = require("./jobStage")(sequelize)
const ImportedDie = require("./importedDie")(sequelize)
const AuditLog = require("./auditLog")(sequelize)
const PlateType = require("./plateType")(sequelize)
const ProcessTemplate = require("./processTemplate")(sequelize)
const ProcessTemplateStage = require("./processTemplateStage")(sequelize)

Supplier.hasMany(MaterialBatch, { foreignKey: "supplierId", as: "batches" })
MaterialBatch.belongsTo(Supplier, { foreignKey: "supplierId", as: "supplier" })

MaterialBatch.hasMany(Job, { foreignKey: "materialBatchId", as: "jobs" })
Job.belongsTo(MaterialBatch, { foreignKey: "materialBatchId", as: "batch" })

Plant.hasMany(Job, { foreignKey: "plantId", as: "jobs" })
Job.belongsTo(Plant, { foreignKey: "plantId", as: "plant" })

DieType.hasMany(Job, { foreignKey: "dieTypeId", as: "jobs" })
Job.belongsTo(DieType, { foreignKey: "dieTypeId", as: "dieType" })

ProcessStage.hasMany(Job, { foreignKey: "currentStageId", as: "currentJobs" })
Job.belongsTo(ProcessStage, { foreignKey: "currentStageId", as: "currentStage" })

Workstation.hasMany(ProcessStage, { foreignKey: "workstationId", as: "stages" })
ProcessStage.belongsTo(Workstation, { foreignKey: "workstationId", as: "workstation" })

User.hasMany(Job, { foreignKey: "createdBy", as: "jobs" })
Job.belongsTo(User, { foreignKey: "createdBy", as: "creator" })

Job.hasMany(JobStageLog, { foreignKey: "jobId", as: "logs" })
JobStageLog.belongsTo(Job, { foreignKey: "jobId", as: "job" })

ProcessStage.hasMany(JobStageLog, { foreignKey: "stageId", as: "logs" })
JobStageLog.belongsTo(ProcessStage, { foreignKey: "stageId", as: "stage" })

Job.hasMany(JobStage, { foreignKey: "jobId", as: "stageSequence" })
JobStage.belongsTo(Job, { foreignKey: "jobId", as: "job" })
JobStage.belongsTo(ProcessStage, { foreignKey: "stageId", as: "stage" })
ProcessStage.hasMany(JobStage, { foreignKey: "stageId", as: "jobStages" })

User.hasMany(JobStageLog, { foreignKey: "performedBy", as: "stageActions" })
JobStageLog.belongsTo(User, { foreignKey: "performedBy", as: "performer" })

FailReason.hasMany(JobStageLog, { foreignKey: "failReasonId", as: "logs" })
JobStageLog.belongsTo(FailReason, { foreignKey: "failReasonId", as: "failReason" })

User.hasMany(AuditLog, { foreignKey: "userId", as: "auditLogs" })
AuditLog.belongsTo(User, { foreignKey: "userId", as: "user" })

ImportedDie.belongsTo(Supplier, { foreignKey: "supplierId", as: "supplier" })
ImportedDie.belongsTo(Plant, { foreignKey: "plantId", as: "plant" })
ImportedDie.belongsTo(DieType, { foreignKey: "dieTypeId", as: "dieType" })

DieType.hasMany(PlateType, { foreignKey: "dieTypeId", as: "plateTypes" })
PlateType.belongsTo(DieType, { foreignKey: "dieTypeId", as: "dieType" })

PlateType.hasMany(ProcessTemplate, { foreignKey: "plateTypeId", as: "templates" })
ProcessTemplate.belongsTo(PlateType, { foreignKey: "plateTypeId", as: "plateType" })

ProcessTemplate.hasMany(ProcessTemplateStage, { foreignKey: "templateId", as: "stages" })
ProcessTemplateStage.belongsTo(ProcessTemplate, { foreignKey: "templateId", as: "template" })
ProcessTemplateStage.belongsTo(ProcessStage, { foreignKey: "stageId", as: "stage" })

PlateType.hasMany(Job, { foreignKey: "plateTypeId", as: "jobs" })
Job.belongsTo(PlateType, { foreignKey: "plateTypeId", as: "plateType" })
Job.belongsTo(ProcessTemplate, { foreignKey: "templateId", as: "template" })

module.exports = {
  sequelize,
  User,
  Supplier,
  Plant,
  MaterialBatch,
  DieType,
  Workstation,
  ProcessStage,
  FailReason,
  Job,
  JobStage,
  JobStageLog,
  ImportedDie,
  AuditLog,
  PlateType,
  ProcessTemplate,
  ProcessTemplateStage,
}
