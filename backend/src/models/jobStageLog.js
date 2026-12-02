const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class JobStageLog extends Model {}

  JobStageLog.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      jobId: { type: DataTypes.INTEGER, allowNull: false },
      stageId: { type: DataTypes.INTEGER, allowNull: false },
      performedBy: { type: DataTypes.INTEGER, allowNull: false },
      failReasonId: { type: DataTypes.INTEGER, allowNull: true },
      result: { type: DataTypes.ENUM("pass", "fail"), allowNull: false },
      failNote: { type: DataTypes.TEXT, allowNull: true },
      attemptNo: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      startedAt: { type: DataTypes.DATE, allowNull: false },
      completedAt: { type: DataTypes.DATE, allowNull: false },
    },
    {
      sequelize,
      modelName: "JobStageLog",
      tableName: "job_stage_logs",
      indexes: [
        { fields: ["job_id"] },
        { fields: ["stage_id", "result"] },
        { unique: true, fields: ["job_id", "stage_id", "attempt_no"] },
      ],
    }
  )

  return JobStageLog
}
