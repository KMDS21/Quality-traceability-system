const { Model, DataTypes } = require("sequelize")

/**
 * The ordered stages one job runs. Each job owns its own sequence so it is not
 * affected when the global process-stage order changes later.
 */
module.exports = (sequelize) => {
  class JobStage extends Model {}

  JobStage.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      jobId: { type: DataTypes.INTEGER, allowNull: false },
      stageId: { type: DataTypes.INTEGER, allowNull: false },
      orderNo: { type: DataTypes.INTEGER, allowNull: false },
      plannedHours: { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    },
    {
      sequelize,
      modelName: "JobStage",
      tableName: "job_stages",
      indexes: [
        { unique: true, fields: ["job_id", "order_no"] },
        { unique: true, fields: ["job_id", "stage_id"] },
      ],
    }
  )

  return JobStage
}