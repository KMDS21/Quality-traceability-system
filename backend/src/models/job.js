const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class Job extends Model {}

  Job.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      jobNo: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      sectionId: { type: DataTypes.INTEGER, allowNull: true },
      dieNo: { type: DataTypes.INTEGER, allowNull: true },
      dieTypeId: { type: DataTypes.INTEGER, allowNull: false },
      plateTypeId: { type: DataTypes.INTEGER, allowNull: true },
      complexity: {
        type: DataTypes.ENUM("none", "simple", "medium", "complex"),
        allowNull: false,
        defaultValue: "none",
      },
      templateId: { type: DataTypes.INTEGER, allowNull: true },
      plantId: { type: DataTypes.INTEGER, allowNull: false },
      materialBatchId: { type: DataTypes.INTEGER, allowNull: false },
      currentStageId: { type: DataTypes.INTEGER, allowNull: true },
      createdBy: { type: DataTypes.INTEGER, allowNull: false },
      status: {
        type: DataTypes.ENUM("in_progress", "completed", "failed"),
        allowNull: false,
        defaultValue: "in_progress",
      },
      notes: { type: DataTypes.TEXT, allowNull: true },
      hardness: { type: DataTypes.STRING(60), allowNull: true },
      currentStageStartedAt: { type: DataTypes.DATE, allowNull: true },
      finishedAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: "Job",
      tableName: "jobs",
      indexes: [
        { fields: ["material_batch_id"] },
        { fields: ["status"] },
        { fields: ["created_at"] },
      ],
    }
  )

  return Job
}
