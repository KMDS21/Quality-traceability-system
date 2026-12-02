const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class ProcessStage extends Model {}

  ProcessStage.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(160), allowNull: false },
      orderNo: { type: DataTypes.INTEGER, allowNull: false, unique: true },
      workstationId: { type: DataTypes.INTEGER, allowNull: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { sequelize, modelName: "ProcessStage", tableName: "process_stages" }
  )

  return ProcessStage
}
