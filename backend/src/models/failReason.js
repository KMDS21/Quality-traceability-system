const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class FailReason extends Model {}

  FailReason.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(160), allowNull: false, unique: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { sequelize, modelName: "FailReason", tableName: "fail_reasons" }
  )

  return FailReason
}
