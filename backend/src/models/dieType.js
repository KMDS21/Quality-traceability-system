const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class DieType extends Model {}

  DieType.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(160), allowNull: false, unique: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { sequelize, modelName: "DieType", tableName: "die_types" }
  )

  return DieType
}
