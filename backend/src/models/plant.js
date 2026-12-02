const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class Plant extends Model {}

  Plant.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(160), allowNull: false, unique: true },
      location: { type: DataTypes.STRING(200), allowNull: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { sequelize, modelName: "Plant", tableName: "plants" }
  )

  return Plant
}
