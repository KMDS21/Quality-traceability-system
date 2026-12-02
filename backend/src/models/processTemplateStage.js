const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class ProcessTemplateStage extends Model {}

  ProcessTemplateStage.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      templateId: { type: DataTypes.INTEGER, allowNull: false },
      stageId: { type: DataTypes.INTEGER, allowNull: false },
      orderNo: { type: DataTypes.INTEGER, allowNull: false },
      plannedHours: { type: DataTypes.DECIMAL(6, 2), allowNull: false },
    },
    {
      sequelize,
      modelName: "ProcessTemplateStage",
      tableName: "process_template_stages",
      indexes: [
        { unique: true, fields: ["template_id", "order_no"] },
        { unique: true, fields: ["template_id", "stage_id"] },
      ],
    }
  )

  return ProcessTemplateStage
}
