const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class Supplier extends Model {}

  Supplier.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(160), allowNull: false, unique: true },
      contact: { type: DataTypes.STRING(200), allowNull: true },
      notes: { type: DataTypes.TEXT, allowNull: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { sequelize, modelName: "Supplier", tableName: "suppliers" }
  )

  return Supplier
}
